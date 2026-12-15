const validator=require("../../v05_Review/Scripts/node_modules/gltf-validator"),fs=require('fs'),path=require('path')
;(async()=>{for(const v of process.argv.slice(2)){
const root=path.resolve(__dirname,'../../..')
const p=path.join(root,v==='v05'||v==='v04'||v==='v06'?'Output/'+v+'_Review/Heroine_Hair_Prototype_'+v+'_WavyShag.glb':'Prototypes/v06/'+v+'.glb')
const data=await validator.validateBytes(new Uint8Array(fs.readFileSync(p)),{maxIssues:2000,uri:path.basename(p)})
fs.writeFileSync(path.join(root,'Reports/v06',v+'_validator.json'),JSON.stringify(data,null,1))
let d=data.issues;console.log(v,d.numErrors,d.numWarnings,d.numInfos,[...new Set(d.messages.map(i=>i.code))])
console.log(d.messages.filter(x=>x.severity===0).slice(0,2))
}})()
