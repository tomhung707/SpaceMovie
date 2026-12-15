"""Read allowlisted quota windows from the installed Codex app-server protocol."""

import argparse
from datetime import datetime, timezone
import json
import subprocess
import queue
import threading
import time

from usage import NA, write


def read_quota(executable):
    events=queue.Queue()
    try:
        process=subprocess.Popen([executable,'app-server','--stdio'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,
                                 stderr=subprocess.DEVNULL,text=True,encoding='utf8')
    except OSError:
        return {'status':NA,'reason':'Codex app-server did not start'}
    def read_responses():
        for line in process.stdout:
            try:
                value=json.loads(line)
            except json.JSONDecodeError:
                continue
            if isinstance(value,dict) and value.get('id') in (1,2):
                events.put(value)
    def send(message):
        process.stdin.write(json.dumps(message)+'\n')
        process.stdin.flush()
    try:
        threading.Thread(target=read_responses,daemon=True).start()
        send({'id':1,'method':'initialize','params':{'clientInfo':{'name':'tomhung-phase20b','version':'1.0.0'}}})
        if 'result' not in events.get(timeout=8):
            return {'status':NA,'reason':'Protocol initialize did not succeed'}
        send({'method':'initialized'})
        send({'id':2,'method':'account/rateLimits/read','params':None})
        response=events.get(timeout=18)
        limits=response.get('result',{}).get('rateLimits') or {}
        windows={}
        for name in ('primary','secondary'):
            row=limits.get(name)
            if isinstance(row,dict) and type(row.get('usedPercent')) in (int,float):
                windows[name]={key:row[key] for key in ('usedPercent','windowDurationMins','resetsAt')
                               if type(row.get(key)) in (int,float)}
        return {'status':'MEASURED_ACCOUNT_SNAPSHOT','source':'account/rateLimits/read',
                'at':datetime.now(timezone.utc).isoformat(),'windows':windows} if windows else {
                    'status':NA,'reason':'No quota windows in official response'}
    except (queue.Empty,OSError):
        return {'status':NA,'reason':'Quota request unavailable or exceeded scoped timeout'}
    finally:
        process.stdin.close()
        try:
            process.wait(timeout=2)
        except subprocess.TimeoutExpired:
            process.terminate()
            process.wait(timeout=5)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--executable',required=True,help='Installed Codex binary')
    parser.add_argument('--output',required=True)
    options=parser.parse_args()
    began=time.perf_counter()
    outcome=read_quota(options.executable)
    outcome['wallSeconds']=round(time.perf_counter()-began,3)
    write(options.output,outcome)
    print(outcome['status'])
