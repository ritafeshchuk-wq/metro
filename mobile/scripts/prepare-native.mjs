import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
const targets = process.argv.slice(2);
if (!targets.length || targets.some(t => !['ios','android'].includes(t))) {
 console.error('Usage: npm run prepare:native -- ios android');
 process.exit(2);
}
function run(cmd,args){
 const result=spawnSync(cmd,args,{stdio:'inherit'});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status??1);
}
run('python3',['scripts/stage.py']);
for(const target of targets){
 if(!existsSync(target))run(process.execPath,['node_modules/@capacitor/cli/bin/capacitor','add',target]);
 else run(process.execPath,['node_modules/@capacitor/cli/bin/capacitor','sync',target]);
 run('python3',['scripts/native-assets.py',target]);
}
