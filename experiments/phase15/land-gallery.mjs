import {certifyBatch} from './gallery.mjs';
import {landRecords,drawLand} from './landforms.mjs';
await certifyBatch('surface-relief',landRecords,drawLand);

