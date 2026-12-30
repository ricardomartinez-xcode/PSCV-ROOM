import sqlite3,re,pathlib
db=sqlite3.connect(':memory:')
db.executescript('CREATE TABLE app_profiles(id TEXT PRIMARY KEY,email TEXT,active INTEGER);'+pathlib.Path('../../migrations/0021_rnid_identity_bindings.sql').read_text())
route=pathlib.Path('../../app/api/auth/relnets/route.ts').read_text()
sqls=re.findall(r'prepare\("([^"]+)"\)',route)
def run(prefix,*args):
 return db.execute(next(s for s in sqls if s.startswith(prefix)),args).fetchall()
for i in range(32):
 e=f'{i}@example.test'
 db.execute('insert into app_profiles values(?,?,1)',(str(i),e))
 run('INSERT INTO rnid_profiles',str(i),'s'+str(i),e,str(i),e)
 assert run('SELECT p.id','s'+str(i),e,e)==[(str(i),str(i))]
e='0@example.test'
run('INSERT INTO rnid_profiles','bad','other',e,'0',e)
assert not run('SELECT p.id','other',e,e)
assert not run('SELECT p.id','s1',e,e)
db.execute("update app_profiles set active=0 where id='0'")
assert not run('SELECT p.id','s0',e,e)
run('INSERT INTO rnid_attempts','a','b','1')
assert not run('DELETE FROM rnid_attempts WHERE state','a','bad')
assert run('DELETE FROM rnid_attempts WHERE state','a','b')==[('1',)]
assert not run('DELETE FROM rnid_attempts WHERE state','a','b')
print('PASS 32 synthetic profiles, duplicate, mismatch, inactive, wrong challenge, one-use state')
