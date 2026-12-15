"""Remove proven rebuildable cache files, with an exact plan and success receipt."""
import argparse
import ctypes
from ctypes import wintypes
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess

HISTORICAL_BUILDS=('out/phase18b-worktree/out/explorer-before',)
SOURCE_SCOPES=('scripts','src','tests','experiments')


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def rooted(root,path):
    path=Path(os.path.abspath(path))
    if not path.is_relative_to(root):
        raise ValueError('Cleanup candidate escapes workspace')
    for item in (path,*path.parents):
        if item==root:
            break
        if getattr(item.lstat(),'st_file_attributes',0)&stat.FILE_ATTRIBUTE_REPARSE_POINT:
            raise ValueError('Cleanup candidate crosses a link')
    return path


def files(directory):
    if not directory.is_dir() or directory.is_symlink() or directory.is_junction():
        return
    for current,dirs,names in os.walk(directory):
        dirs[:]=[name for name in dirs if not (Path(current)/name).is_symlink() and not (Path(current)/name).is_junction()]
        for name in names:
            yield Path(current)/name


def tracked(root, directory):
    return set(subprocess.check_output(['git','-C',str(root),'ls-files','-z','--',directory],encoding='utf8').split('\0'))


def candidate(root,file,source,known,kind):
    try:
        file,source=rooted(root,file),rooted(root,source)
        relative=file.relative_to(root).as_posix()
        if relative in known:
            return None
        info=file.stat()
        if not stat.S_ISREG(info.st_mode) or info.st_nlink!=1 or file.samefile(source):
            return None
        if getattr(info,'st_file_attributes',0)&(stat.FILE_ATTRIBUTE_SPARSE_FILE|stat.FILE_ATTRIBUTE_COMPRESSED):
            return None
        digest=sha(file)
        if kind=='EXPLORER_COPY' and (info.st_size!=source.stat().st_size or digest!=sha(source)):
            return None
        if kind=='BYTECODE':
            with file.open('rb') as handle:
                if handle.read(4)!=importlib.util.MAGIC_NUMBER:
                    return None
        return {'path':relative,'source':source.relative_to(root).as_posix(),'sha256':digest,'kind':kind,
                'inode':info.st_ino,'bytes':info.st_size}
    except (OSError,ValueError):
        return None


def plan(root):
    results=[]
    for scope in SOURCE_SCOPES:
        known=tracked(root,scope)
        for file in files(root/scope):
            match=re.fullmatch(r'(.+)\.cpython-\d+(?:\.opt-\d+)?\.pyc',file.name)
            if match and file.parent.name=='__pycache__':
                row=candidate(root,file,file.parents[1]/(match[1]+'.py'),known,'BYTECODE')
                if row:
                    results.append(row)
    for scope in HISTORICAL_BUILDS:
        base=root/scope
        known=tracked(root,scope)
        owner=base.parents[1]
        if not (owner/'.git').is_file():
            continue
        owner_scope=base.relative_to(owner).as_posix()
        known.update((owner/name).relative_to(root).as_posix() for name in tracked(owner,owner_scope) if name)
        for file in files(base):
            if file.suffix.lower() not in ('.wav','.mp3','.ogg','.m4a'):
                continue
            source=root/'public'/file.relative_to(base)
            row=candidate(root,file,source,known,'EXPLORER_COPY')
            if row:
                results.append(row)
    return sorted(results,key=lambda row:row['path'])


def cluster_size(root,kernel):
    cluster, sector, free, total=(wintypes.DWORD() for _ in range(4))
    success=kernel.GetDiskFreeSpaceW(str(Path(root.anchor)),*(ctypes.byref(x) for x in (cluster,sector,free,total)))
    return cluster.value*sector.value if success else None


class FileInfo(ctypes.Structure):
    _fields_=[('attributes',wintypes.DWORD),('creation',wintypes.FILETIME),('access',wintypes.FILETIME),
              ('write',wintypes.FILETIME),('volume',wintypes.DWORD),('sizeHi',wintypes.DWORD),('sizeLo',wintypes.DWORD),
              ('links',wintypes.DWORD),('indexHi',wintypes.DWORD),('indexLo',wintypes.DWORD)]


def remove_exclusive(path,row,kernel):
    create=kernel.CreateFileW
    create.argtypes=[wintypes.LPCWSTR,wintypes.DWORD,wintypes.DWORD,ctypes.c_void_p,wintypes.DWORD,wintypes.DWORD,wintypes.HANDLE]
    create.restype=wintypes.HANDLE
    kernel.GetFileInformationByHandle.argtypes=[wintypes.HANDLE,ctypes.POINTER(FileInfo)]
    kernel.SetFileInformationByHandle.argtypes=[wintypes.HANDLE,ctypes.c_int,ctypes.c_void_p,wintypes.DWORD]
    kernel.CloseHandle.argtypes=[wintypes.HANDLE]
    handle=create(str(path),0x10000,0,None,3,0x00200000,None)
    if handle==ctypes.c_void_p(-1).value:
        return False
    try:
        info=FileInfo()
        if not kernel.GetFileInformationByHandle(handle,ctypes.byref(info)):
            return False
        size=(info.sizeHi<<32)|info.sizeLo
        inode=(info.indexHi<<32)|info.indexLo
        if info.links!=1 or size!=row['bytes'] or inode!=row['inode'] or info.attributes&stat.FILE_ATTRIBUTE_REPARSE_POINT:
            return False
        delete=ctypes.c_ubyte(1)
        return bool(kernel.SetFileInformationByHandle(handle,4,ctypes.byref(delete),ctypes.sizeof(delete)))
    finally:
        kernel.CloseHandle(handle)


def apply(root,rows):
    kernel=ctypes.WinDLL('kernel32',use_last_error=True)
    cluster=cluster_size(root,kernel)
    touched=[]
    skipped=[]
    before=shutil.disk_usage(root).free
    for row in rows:
        try:
            path=rooted(root,root/row['path'])
            source=rooted(root,root/row['source'])
            fresh=candidate(root,path,source,set(),row['kind'])
            if fresh==row and remove_exclusive(path,row,kernel) and not path.exists():
                touched.append(row)
            else:
                skipped.append(row['path'])
        except (OSError,ValueError):
            skipped.append(row['path'])
    after=shutil.disk_usage(root).free
    return {'removed':touched,'skipped':skipped,'fileCount':len(touched),
            'logicalBytesRemoved':sum(row['bytes'] for row in touched),'volumeFreeBytesBefore':before,
            'volumeFreeBytesAfter':after,'observedFreeByteDelta':after-before,
            'nominalAllocatedBytesOfRemovedFiles':sum(((row['bytes']+cluster-1)//cluster)*cluster for row in touched) if cluster else None,
            'accounting':'Free byte delta measured on volume, includes concurrent writers. Allocation is cluster-rounded, small resident files may use less.'}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=('dry-run','apply'))
    parser.add_argument('--workspace',type=Path,default=Path.cwd())
    parser.add_argument('--report',type=Path,required=True)
    args=parser.parse_args()
    root=args.workspace.resolve(strict=True)
    git_root=Path(subprocess.check_output(['git','-C',str(root),'rev-parse','--show-toplevel'],text=True).strip()).resolve()
    if root!=git_root:
        raise ValueError('Select a workspace Git root')
    rows=plan(root)
    data={'action':args.action,'candidateCount':len(rows),'candidateLogicalBytes':sum(row['bytes'] for row in rows)}
    if args.action=='apply':
        data.update(apply(root,rows))
    else:
        data['candidates']=rows
    args.report.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print({key:value for key,value in data.items() if not isinstance(value,list)})
