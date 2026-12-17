'use strict';
// Frozen synthetic corpus. A chain links a service to a shared queue and a downstream module.
const domains=[
 ['dev','Orchid','render','poster','print'],
 ['holdout','Basalt','dispatch','shipment','dock'],
 ['holdout','Cirrus','publish','episode','studio'],
 ['holdout','Fjord','reserve','berth','marina'],
 ['holdout','Quill','restore','volume','archive']
];
const names='amber birch coral dune elm flax glade hazel iris jade kite lilac moss nova opal pine reed sand teal urn vale wren xenia yew'.split(' ');
function cases([split,name,verb,object,site]){
 const docs=[],tasks=[];
 for(let i=0;i<names.length;i++){
 const code=names[i],queue='bus-'+names[(i*7+5)%24],module=site+'-'+names[(i*5+3)%24];
 const add=(content,tags,extra={})=>docs.push({content,metadata:{kind:'fact',summary:content,appliesTo:{technologies:['sqlite'],harnesses:['pi'],...tags},...extra}})-1;
 const a=add(`${code} ${verb} gateway handles the ${object} through ${queue}.`,{topics:[queue],modules:[code]});
 const b=add(`Retries on ${queue} use ${module} with a delay of ${11+i} minutes.`,{topics:[queue],modules:[module]});
 const c=add(`${module} duty contact is operator ${names[(i+9)%24]}.`,{modules:[module]});
 add(`Schedule for ${site} ${code} expires after ${43+i} days.`,{topics:['calendar'],modules:[code]});
 add(`Cold storage assigned to ${code} ${object} is bay ${90-i}.`,{topics:['storage'],modules:[code]});
 add(`${code} ${verb} gateway retired route ${i}.`,{topics:[queue]},{validUntil:'2020-01-01T00:00:00Z'});
 add(`${code} ${verb} gateway alternative ${i}.`,{topics:[queue],harnesses:['codex']});
 if(i<4)tasks.push({type:'direct',query:`${code} ${verb} gateway`,need:[a]},
 {type:'one',query:`${code} ${verb} gateway retry delay`,need:[a,b]},
 {type:'two',query:`${code} ${verb} gateway duty contact`,need:[a,b,c]},
 {type:'symptom',query:`who can help when ${code} cannot ${verb} a ${object}`,need:[a,b,c]},
 {type:'unrelated',query:`${code} ${verb} gateway opening ceremony tickets`,need:[]});
 }
 return {split,name,docs,tasks};
}
module.exports=domains.map(cases);
