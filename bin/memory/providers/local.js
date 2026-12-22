'use strict';
// Local, synchronous adapter for the CLI. SQLite is the authority for all text.
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const {spawnSync}=require('node:child_process');
const {MemoryError,text}=require('../store');
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const fail=code=>{throw new MemoryError(code,'Local semantic search unavailable: '+code);};
const dimensions=1024;
function infer(op,query,texts,timeout=10000){
  const {endpoint}=require('./lifecycle');
  const send=socket=>spawnSync('curl',['-q','--silent','--fail','--noproxy','*','--unix-socket',socket,
    '--data-binary','@-','http://localhost/infer'],{input:JSON.stringify({op,query,texts}),encoding:'utf8',timeout,maxBuffer:4*1024*1024});
  let result=send(endpoint());
  // Retry a broken local connection once. Do not retry model errors or timeouts.
  if(!process.env.CSL_MEMORY_SOCKET&&[7,52,55,56].includes(result.status))result=send(endpoint(true));
  if(result.error?.code==='ETIMEDOUT')fail('MODEL_TIMEOUT');
  if(result.status!==0)fail('MODEL_UNAVAILABLE');
  let data;
  try {data=JSON.parse(result.stdout);}catch{fail('MODEL_RESPONSE');}
  if(!/^[a-f0-9]{64}$/.test(data?.model)||!Array.isArray(data.values)||data.values.length!==(texts?.length??1))fail('MODEL_RESPONSE');
  if(op==='rerank'){
    if(!data.values.every(v=>Number.isFinite(v)&&v>=0&&v<=1))fail('MODEL_RESPONSE');
  }else data.values=data.values.map(normalize);
  return data;
}
function normalize(v){
  if(!Array.isArray(v)||v.length!==dimensions||!v.every(Number.isFinite))fail('INVALID_VECTOR');
  const norm=Math.hypot(...v);
  if(!Number.isFinite(norm)||!norm)fail('INVALID_VECTOR');
  return Float32Array.from(v,x=>x/norm);
}
function fileFor(scope){
  const root=process.env.CSL_AGENT_KIT_HOME||path.join(os.homedir(),'.csl-agent-kit');
  return path.resolve(root,'memory','vectors',hash([scope.kind,scope.projectId||null])+'.sqlite');
}
function database(file,readOnly){
  const sqlite=process.getBuiltinModule?.('node:sqlite');
  if(!sqlite)fail('NATIVE_SQLITE_REQUIRED');
  return new sqlite.DatabaseSync(file,{readOnly});
}
// Use a stable lock file because a full rebuild replaces the index inode.
// Never hold a primary database transaction during inference.
function exclusive(scope,work){
  const file=fileFor(scope);
  const dir=path.resolve(path.dirname(file),'..','vector-locks');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const lock=database(path.join(dir,path.basename(file)),false);
  try{
    lock.exec('PRAGMA busy_timeout=500; BEGIN IMMEDIATE');
    return work(file);
  }finally{lock.close();}
}
const document = r=>[r.content,r.applicability].filter(Boolean).join('\n');
const digest = (r,model)=>hash(['document-v1',model,document(r)]);
function documents(rows,timeout){
  return infer('documents',undefined,rows.map(document),timeout);
}
function rebuild(store,scope,filter){
  return exclusive(scope,()=>build(store,scope,filter));
}
function build(store,scope,filter,empty=false){
  if(store.version!==2)fail('INIT_REQUIRED');
  const file=fileFor(scope),temp=file+'.'+randomUUID();
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  fs.closeSync(fs.openSync(temp,'wx',0o600));
  let db,count=0,model;
  try {
    db=database(temp,false);
    db.exec('CREATE TABLE vectors(id TEXT PRIMARY KEY, revision INTEGER NOT NULL, embedding BLOB NOT NULL, input_digest TEXT); CREATE TABLE manifest(version INTEGER,model TEXT,dimensions INTEGER,scope TEXT); BEGIN');
    const insert=db.prepare('INSERT INTO vectors VALUES(?,?,?,?)');
    let last=0;
    while(!empty){
      const rows=store.query(`SELECT m.rowid AS pos,m.id,m.revision,m.content,m.applicability FROM memories m WHERE (${filter}) AND m.status='active' AND m.rowid>${last} ORDER BY m.rowid LIMIT 16`);
      if(!rows.length)break;
      const batch=documents(rows,120000);
      if(model&&model!==batch.model)fail('MODEL_CHANGED');
      model=batch.model;
      rows.forEach((r,i)=>insert.run(r.id,r.revision,Buffer.from(batch.values[i].buffer),digest(r,model)));
      count+=rows.length;last=rows.at(-1).pos;
    }
    db.prepare('INSERT INTO manifest VALUES(1,?,?,?)').run(model||'',dimensions,path.basename(file));
    db.exec('COMMIT');db.close();db=null;
    fs.renameSync(temp,file);
    return {ok:true,data:{scope,model,count,dimensions,bytes:fs.statSync(file).size}};
  }finally{db?.close();fs.rmSync(temp,{force:true});}
}
function sync(store,scope,filter,automatic=false,initialize=false){
  const weights=require('./llama-install');
  // Never opt a missing scope into a custom endpoint or trigger a download.
  const canCreate=()=> (automatic || initialize) && weights.selected() && weights.installed();
  if(!fs.existsSync(fileFor(scope)) && !canCreate()){
    if(automatic)return;
    fail('INDEX_MISSING');
  }
  if(store.version!==2)fail('INIT_REQUIRED');
  return exclusive(scope,file=>{
    if(!fs.existsSync(file)){
      if(!canCreate())fail('INDEX_MISSING');
      // Publish only the schema under the scope lock. The regular sync below
      // retains its write-time batch limit and revision checks.
      build(store,scope,filter,true);
    }
    const db=database(file,false);
    try{
      const meta=db.prepare('SELECT * FROM manifest').get();
      if(meta?.version!==1||meta.scope!==path.basename(file)||meta.dimensions!==dimensions)fail('INDEX_MISMATCH');
      const active=`(${filter}) AND m.status='active'`;
      const current=new Map(store.query(`SELECT m.id,m.revision FROM memories m WHERE ${active} ORDER BY m.rowid`)
        .map(r=>[r.id,r.revision]));
      if(!db.prepare('PRAGMA table_info(vectors)').all().some(c=>c.name==='input_digest')) db.exec('ALTER TABLE vectors ADD COLUMN input_digest TEXT');
      const obsolete=[], reusable=[];
      for(const row of db.prepare('SELECT id,revision,input_digest FROM vectors').iterate()){
        if(current.get(row.id)===row.revision){current.delete(row.id);continue;}
        if(current.has(row.id) && meta.model && row.input_digest){
          const latest=store.query(`SELECT m.content,m.applicability,m.revision FROM memories m WHERE ${active} AND m.id=${text(row.id)}`)[0];
          if(latest && row.input_digest===digest(latest,meta.model)){
            reusable.push([latest.revision,row.id]);
            current.delete(row.id);
            continue;
          }
        }
        obsolete.push(row.id);
      }
      // Retire old revisions even if the embedding service is offline.
      if(obsolete.length || reusable.length){
        db.exec('BEGIN IMMEDIATE');
        const reuse=db.prepare('UPDATE vectors SET revision=? WHERE id=?');
        for(const row of reusable)reuse.run(...row);
        const remove=db.prepare('DELETE FROM vectors WHERE id=?');
        for(const id of obsolete)remove.run(id);
        db.exec('COMMIT');
      }
      const pending=[...current.keys()];
      let updated=0;
      const insert=db.prepare('INSERT INTO vectors VALUES(?,?,?,?)');
      for(let i=0;i<pending.length;i+=16){
        const ids=pending.slice(i,i+16).map(id=>text(id)).join(',');
        const where=`${active} AND m.id IN (${ids})`;
        const rows=store.query(`SELECT m.id,m.revision,m.content,m.applicability FROM memories m WHERE ${where}`);
        if(!rows.length)continue;
        const batch=documents(rows,automatic?10000:120000);
        if(meta.model&&meta.model!==batch.model)fail('MODEL_CHANGED');
        const latest=new Map(store.query(`SELECT m.id,m.revision FROM memories m WHERE ${where}`).map(r=>[r.id,r.revision]));
        db.exec('BEGIN IMMEDIATE');
        if(!meta.model){
          meta.model=batch.model;
          db.prepare('UPDATE manifest SET model=?').run(meta.model);
        }
        rows.forEach((row,j)=>{
          if(latest.get(row.id)!==row.revision)return;
          insert.run(row.id,row.revision,Buffer.from(batch.values[j].buffer),digest(row,meta.model));
          updated++;
        });
        db.exec('COMMIT');
        if(automatic)break; // Bound write latency after a long outage.
      }
      return {ok:true,data:{scope,model:meta.model,updated,reused:reusable.length,removed:obsolete.length,skipped:pending.length-updated}};
    }finally{db.close();}
  });
}
function nearest(rows,query,minimum=.45){
  return nearestMany(rows,[query],minimum)[0];
}
function nearestMany(rows,queries,minimum=.45){
  const groups=new Map(),hits=queries.map(()=>[]);
  for(const row of rows){
    const file=fileFor({kind:row.scope,projectId:row.project_id});
    if(!groups.has(file))groups.set(file,new Map());
    groups.get(file).set(row.id,row.revision);
  }
  if(!rows.length)return hits;
  for(const file of groups.keys())if(!fs.existsSync(file))fail('INDEX_MISSING');
  const {model,values:targets}=queries.length===1?infer('query',queries[0]):infer('queries',undefined,queries);
  for(const [file,wanted] of groups){
    const db=database(file,true);
    try{
      const meta=db.prepare('SELECT * FROM manifest').get();
      if(meta?.version!==1||meta.scope!==path.basename(file)||meta.model!==model||meta.dimensions!==dimensions)fail('INDEX_MISMATCH');
      for(const row of db.prepare('SELECT * FROM vectors').iterate()){
        if(wanted.get(row.id)!==row.revision)continue;
        wanted.delete(row.id);
        const bytes=row.embedding;
        if(bytes.length!==dimensions*4)fail('INVALID_VECTOR');
        const vector=new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
        let norm=0;
        for(let i=0;i<dimensions;i++)norm+=vector[i]*vector[i];
        if(!Number.isFinite(norm)||Math.abs(norm-1)>.001)fail('INVALID_VECTOR');
        for(const [index,target] of targets.entries()){
          let score=0;
          for(let i=0;i<dimensions;i++)score+=vector[i]*target[i];
          if(score>=minimum)hits[index].push({id:row.id,revision:row.revision,score});
        }
      }
      if(wanted.size)fail('INDEX_STALE');
    }finally{db.close();}
  }
  return hits.map(list=>list.sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,20));
}
module.exports={fileFor,rebuild,sync,nearest,nearestMany,infer};
