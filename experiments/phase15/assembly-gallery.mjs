import {certifyBatch} from './gallery.mjs';
import {builtins,record,drawAssembly} from './fabrication.mjs';
const rows=builtins.map(record);
await certifyBatch('instruments-and-references',rows,(e,ctx)=>drawAssembly(rows.find(r=>r.id===e.asset),e,ctx));

