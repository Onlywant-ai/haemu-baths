import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { buildWorld } from '../src/scene/world.mjs';
import { atlasWidth } from '../src/scene/mesh.mjs';
import { SUN,SUN_COLOR } from '../src/scene/palette.mjs';

function run(command,args) {
  const r=spawnSync(command,args,{stdio:'inherit'});
  if (r.error || r.status!==0) throw r.error || new Error(command+' returned '+r.status);
}
function compile() {
  if(process.platform==='win32') {
    const where=(process.env['ProgramFiles(x86)']||'C:/Program Files (x86)')+'/Microsoft Visual Studio/Installer/vswhere.exe';
    if(existsSync(where)){
      const vs=spawnSync(where,['-latest','-products','*','-requires','Microsoft.VisualStudio.Component.VC.Tools.x86.x64','-property','installationPath'],{encoding:'utf8'}).stdout?.trim();
      if(vs){
        const vc=vs+'\\VC\\Auxiliary\\Build\\vcvars64.bat';
        writeFileSync('.work/compile.cmd','@echo off\r\nset "PATH=%ProgramFiles(x86)%\\Microsoft Visual Studio\\Installer;%PATH%"\r\ncall "'+vc+'" >nul\r\nif errorlevel 1 exit /b 1\r\ncl /nologo /std:c++17 /O2 /EHsc /fp:fast /arch:AVX2 /Fo:.work\\baker.obj /Fe:.work\\baker.exe tools\\irradiance.cpp\r\n');
        run('cmd.exe',['/d','/c','.work\\compile.cmd']);
        return '.work/baker.exe';
      }
    }
  }
  run(process.env.CXX||'c++',['-O3','-march=native','-std=c++17','-pthread','tools/irradiance.cpp','-o','.work/baker']);
  return '.work/baker';
}
mkdirSync('.work',{recursive:true});
const [samples,bounces,threads]=process.argv.slice(2);
const spp=Number(samples||256),depth=Number(bounces||3);
if (![spp,depth].every(n=>Number.isInteger(n)&&n>0) || depth>10 || spp>65536) throw Error('Expected paths (1..65536), bounces (1..10)');
const world=buildWorld(true);
const header=Buffer.alloc(36);
const charts=world.charts.length/31;
header.writeUInt32LE(atlasWidth,0);
header.writeUInt32LE(world.height,4);
header.writeUInt32LE(charts,8);
SUN.forEach((f,i)=>header.writeFloatLE(f,12+i*4));
SUN_COLOR.forEach((f,i)=>header.writeFloatLE(f,24+i*4));
const input=Buffer.concat([header,Buffer.from(world.charts.buffer)]);
const hash=createHash('sha256').update(input).digest('hex');
writeFileSync('.work/scene.bin',input);
console.log('Light samples',world.samples,'size',atlasWidth,world.height,hash.slice(0,12));
const exe=compile();
run(exe,['.work/scene.bin','.work/light.rgba',String(spp),String(depth),...(threads?[threads]:[])]);
const raw=readFileSync('.work/light.rgba');
if(raw.length!==atlasWidth*world.height*4) throw Error('Invalid lightmap size');
const compressed=gzipSync(raw,{level:9});
writeFileSync('assets/irradiance.bin',compressed);
writeFileSync('assets/bake.json',JSON.stringify({sha256:hash,charts,samples:world.samples,width:atlasWidth,height:world.height,spp,depth},null,2)+'\n');
console.log('Compressed irradiance',compressed.length,'bytes');
