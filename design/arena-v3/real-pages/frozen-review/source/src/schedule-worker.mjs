import {schedule} from "./engine.mjs";
self.onmessage=({data})=>{try{const {t,courts,duration,rest,options}=data;self.postMessage({result:schedule(t,courts,duration,rest,options)})}catch(e){self.postMessage({error:e.message})}};
