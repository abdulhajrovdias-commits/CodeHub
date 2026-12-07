import ctypes
import math, random, collections, itertools, functools, statistics, decimal, fractions, re, string, datetime, heapq, bisect, operator, sys, io
import errno
import json
import resource
import sys

# Load everything needed by the supervisor before locking down syscalls.
request = json.loads(sys.stdin.readline())
lib = ctypes.CDLL("libseccomp.so.2")
lib.seccomp_init.argtypes = [ctypes.c_uint32]
lib.seccomp_init.restype = ctypes.c_void_p
lib.seccomp_syscall_resolve_name.argtypes = [ctypes.c_char_p]
lib.seccomp_rule_add.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int, ctypes.c_uint]
lib.seccomp_load.argtypes = [ctypes.c_void_p]
lib.seccomp_release.argtypes = [ctypes.c_void_p]
ctx = lib.seccomp_init(0x00050000 | errno.EPERM)
if not ctx:
    raise RuntimeError("Sandbox initialization failed")
# No socket, exec, fork, signal-to-other-process, ptrace, or file opening.
# Common educational modules are preloaded before the filter is active.
allowed = """read write readv writev close fstat newfstatat stat lstat statx lseek
    mmap mprotect munmap mremap brk madvise rt_sigaction rt_sigprocmask rt_sigreturn
    sigaltstack futex getrandom clock_gettime clock_nanosleep nanosleep gettimeofday
    getpid gettid getuid geteuid getgid getegid getcwd getdents64 readlink readlinkat
    sched_yield
    exit exit_group uname getrusage times""".split()
for name in allowed:
    number = lib.seccomp_syscall_resolve_name(name.encode())
    if number >= 0 and lib.seccomp_rule_add(ctx, 0x7fff0000, number, 0) != 0:
        raise RuntimeError("Sandbox rule failed")
resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
resource.setrlimit(resource.RLIMIT_AS, (192*1024*1024,)*2)
resource.setrlimit(resource.RLIMIT_FSIZE, (16384,)*2)
resource.setrlimit(resource.RLIMIT_NOFILE, (32,)*2)
resource.setrlimit(resource.RLIMIT_CORE, (0,0))
# Do not inherit request streams or secrets.
import io
sys.stdin = io.StringIO(request["stdin"])
if lib.seccomp_load(ctx) != 0:
    raise RuntimeError("Sandbox activation failed")
lib.seccomp_release(ctx)
exec(compile(request["code"], "<student>", "exec"), {"__name__": "__main__"})
