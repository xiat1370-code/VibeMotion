export type ParamValue=number|string|boolean
export type Params=Record<string,ParamValue>
export type Field={
  type:'number'|'color'|'boolean'|'text'|'select';label:string;default:ParamValue;unit:string
  group:string;animatable:boolean;multiline?:boolean;step?:number;min?:number;max?:number;maxLength?:number;allowEmpty?:boolean;options?:{value:string;label:string}[]
}
export type Manifest={
  id:string;version:string;name:string;category:'text'|'ui'|'fx'|'scene';description:string
  preview:{time:number;background:string;zoom:number};renderer:string;defaultDuration:number;seed:number;fps:number
  parameterSchema:Record<string,Field>;exampleParams:Params;tags:Record<string,string[]>;supportedTriggers:string[]
  requiresBackdrop:boolean;supportsAlpha:boolean;supportsOfflineRender:boolean;limitations:string[]
  inputs:string[];dependencies:Record<string,string>;license:string
}
export type Ease=string|[number,number,number,number]
export type Key={at:number;value:number|string;ease?:Ease}
export type Timing={trigger?:string;cycles?:number;delay?:number;direction?:string;curve?:Ease;enter?:string;exit?:string;attack?:number;release?:number;strength?:number}
export type Layer={
  sourceDuration?:number;sourceOffset?:number;playback?:'loop'|'hold'|'pingpong'
  name?:string;locked?:boolean;sourceIn?:number;sourceOut?:number;scaleX?:number;scaleY?:number
  blend?:string;rotation?:number;anchorX?:number;anchorY?:number;tracks?:Record<string,Key[]>;motion?:Timing
  id:string;version:string;uid:string;params:Params;position:{x:number;y:number};scale:number;opacity:number
  start:number;end:number;seed:number;visible:boolean;triggerCurve:string|{t:number;x:number;y:number;press:number;scroll:number}[]
}
export type Asset={uri:string;name:string;license:'user-supplied'|'generated'}
export type Scene={
  schemaVersion:number;name:string;canvasSize:{width:number;height:number};timeline:{duration:number;fps:number;workArea?:[number,number]}
  backgroundMode:string;backgroundColor:string;layers:Layer[];assets:{backdrop?:Asset;model?:Asset}
}
export type LibraryData={presets:Manifest[];thumbs:Record<string,string>;hash:string;diskFree:number}
export type Player={
  time:number;playing:boolean;project:Scene;setTime:(t:number)=>void;play:()=>void;pause:()=>void
  at:(uid:string)=>Layer|undefined;dispose:()=>void;resize:(w:number,h:number,dpr?:number)=>void;setProject:(p:Scene)=>Promise<void>
  setPointer:(v:null|{x:number;y:number;press:number;scroll:number},uid?:string)=>void
}
export type Job={id:string;name:string;status:string;frame:number;total:number;dimensions:string;format:string
  fps:number;output:string;file?:string;warnings?:string[];error?:string;timings?:{total:number}}
export type Saved={id:string;kind:string;name:string;layers:string[];date:string;error?:string;thumb?:boolean;versions?:number;editable?:boolean}
export type Target={id:string;token:string;kind:'variant'|'project'}
export type Draft={id:string;updated:string;name:string;time:number}
export type Opened={project:Scene;target:Target|null;selection?:string;time?:number}
export type Panel='params'|'layers'|'source'
export type Modal='agent'|'assets'|'transfer'|'export'|'jobs'|'save'|'canvas'|'add'|'projects'|'help'|'info'|'collection'|'import'|null
export type Mode='browse'|'stage'|'inspect'
export type Commit=(scene:Scene,group?:string)=>void
export type Notify=(message:string,error?:boolean)=>void
export type PatchLayer=(change:Partial<Layer>,group?:string)=>void
declare global {
  interface Window {
    vmRequestClose?:()=>boolean
    vmFlushDraft?:()=>Promise<void>
    vmDesktop?:{cli:string;tools:()=>void}
    chrome?:{webview?:{postMessage:(message:string)=>void}}
    VibeMotion:{
      mount:(c:HTMLCanvasElement,p:Scene,opts:{onFrame:(time:number)=>void;onError:(err:Error)=>void;loop:boolean;workArea?:boolean})=>Promise<Player>
      bindInteractions:(c:HTMLCanvasElement,p:Player,o:{layer:()=>string;triggers:()=>string[]})=>()=>void
    }
  }
}

