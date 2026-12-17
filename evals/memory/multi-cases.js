'use strict';
// Six independently named synthetic collections. In each, six operating profiles
// have different values for the same nine settings. Field labels and prose differ.
const domains=[
 ['Kestrel','weather station','coastal summit airport tundra harbor valley',[
  ['interval','sampling cadence in seconds','Sensor polling runs every {v} seconds.'],['datum','height reference','Elevations refer to datum {v}.'],['bucket','raw archive container','Write unmodified measurements to bucket {v}.'],['codec','compression format','Hourly blocks must be compressed using {v}.'],['offset','thermometer correction in tenths','Add {v} tenths to the temperature reading before reporting.'],['owner','team signing maintenance','Calibration needs approval from {v}.'],['days','raw retention in days','Discard source observations after {v} days.'],['channel','alert destination','Send outages to the {v} channel.'],['unit','wind unit','Report gust speeds in {v}.']]],
 ['Folio','library loans','mobile campus downtown museum reserve annex',[
  ['term','loan duration in days','Books are due after {v} days.'],['desk','collection desk','Readers collect reservations at desk {v}.'],['limit','maximum simultaneous loans','A reader may have at most {v} books out.'],['renewals','allowed extensions','A loan can be renewed {v} times.'],['shelf','returns shelf','Leave returned copies on shelf {v}.'],['fee','late charge in cents','Overdue items cost {v} cents per day.'],['hold','reservation window in hours','A reserved book is released after {v} hours.'],['label','label template','Print spine stickers with layout {v}.'],['team','lost item reviewer','Missing books must be cleared by {v}.']]],
 ['Trellis','greenhouse automation','fern orchid citrus moss cactus bamboo',[
  ['temp','night temperature target','夜间温控设定值为 {v} 摄氏度。'],['zone','watering circuit','滴灌阀门使用回路 {v}。'],['duration','lighting hours','每日补光持续 {v} 小时。'],['alarm','humidity warning threshold','相对湿度达到 {v} 时发送预警。'],['fan','air circulation unit','空气循环必须启用风机 {v}。'],['interval','inspection interval in days','巡检周期为 {v} 天。'],['tank','nutrient reservoir','从储液箱 {v} 取营养液。'],['meter','power meter','用电量由电表 {v} 记录。'],['crew','responsible gardeners','养护责任班组为 {v}。']]],
 ['Cobalt','audio mastering','podcast concert trailer radio lecture audiobook',[
  ['rate','采样率','Use a sample rate of {v} kHz.'],['format','音频封装格式','The final audio container must be {v}.'],['level','响度目标','Normalize loudness to {v} LUFS.'],['preset','降噪预设','Select noise suppression preset {v}.'],['folder','成品目录','Place the finished master in directory {v}.'],['track','旁白轨道编号','Narration belongs on track {v}.'],['lead','片头静音毫秒数','Prepend {v} milliseconds of silence.'],['mixer','混音负责人','Mix approval belongs to engineer {v}.'],['cover','封面版式','The cover uses artwork template {v}.']]],
 ['Waypost','railway timetable','express commuter sleeper shuttle tourist local',[
  ['platform','boarding platform','The departure board assigns platform {v}.'],['buffer','transfer allowance in minutes','Leave {v} minutes between connecting trains.'],['gate','ticket checkpoint','Passengers validate tickets at gate {v}.'],['coach','bicycle carriage','Store bicycles in car {v}.'],['cutoff','boarding cutoff in minutes','Close the doors {v} minutes before departure.'],['team','dispatch authority','Only team {v} can release the train.'],['bay','luggage storage bay','Stow large bags in compartment {v}.'],['route','line identifier','The scheduled line code is {v}.'],['seats','accessible seat count','Reserve {v} wheelchair spaces.']]],
 ['Lumen','print shop','poster catalog postcard invitation booklet calendar',[
  ['paper','paper stock code','Use stock {v} for the print run.'],['bleed','bleed margin in mm','Extend artwork {v} millimeters beyond the cut line.'],['profile','color profile','Convert the artwork with ICC profile {v}.'],['copies','proof count','The customer must review {v} proof copies.'],['press','printer identifier','Route the job to press {v}.'],['finish','surface finish code','Apply coating {v} to the front.'],['tray','feed tray','Load sheets in feeder {v}.'],['dpi','resolution in dpi','Raster images require {v} dots per inch.'],['inspector','quality reviewer','Final inspection is assigned to {v}.']]]
];
const numeric=new Set('interval offset days term limit renewals fee hold temp duration alarm rate level track lead buffer cutoff seats bleed copies dpi'.split(' '));
const values={rate:['48','96','44','32','88','192'],level:['-14','-12','-23','-18','-16','-20'],format:['WAV','FLAC','AIFF','CAF','OGG','MP4'],unit:['knots','mph','kph','fps','mps','cmps'],codec:['gzip','zstd','lz4','brotli','xz','snappy']};
const patterns=[[0],[5],[1,6],[2,7],[0,3,4,8],[1,2,5,7],[3,4,6,8],[]];
module.exports=domains.map(([name,domain,profiles,fields],g)=>{
  const modes=profiles.split(' '),docs=[],answers=[];
  for(let j=0;j<9;j++)for(let p=0;p<6;p++){
    const [key,,body]=fields[j];
    const number=1+(p*7+j*13+g*17)%59;
    const value=values[key]?.[p]??(numeric.has(key)?String(number):['Jade','Ivory','Plum','Ash','Coral','Pearl'][(p+j)%6]+number);
    const sentence=`${name} ${modes[p]} • ${body.replace('{v}',value)}`;
    docs.push([j%2?'constraint':'fact',sentence,'']);answers.push(value);
  }
  const tasks=patterns.map((pattern,i)=>{
    const p=(i+g)%6;
    const cols=pattern.map(j=>(j+g)%9);
    const labels=cols.map(j=>fields[j][1]);
    const short=name+' '+modes[p];
    const request=`${short} ${domain}. `+(labels.length?`Supply ${labels.join(', ')}.`:'Which vendor supplies the emergency generator?');
    const expected=Object.fromEntries(cols.map(j=>[fields[j][0],[answers[j*6+p],j*6+p]]));
    if(!cols.length)expected.vendor=['unknown'];
    return [request,short,expected,cols.filter(j=>j%2).map(j=>fields[j][0])];
  });
  return {name,docs,tasks};
});
