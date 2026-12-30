import pathlib,sqlite3,re
root=pathlib.Path(__file__).resolve().parent
src=(root/'../../lib/server/profile-switch.ts').read_text()
scope=re.search(r'const scope = `([^`]+)`',src)[1]
sql=[s.replace('${scope}',scope) for s in re.findall(r'prepare\(`([^`]+)`',src)]
db=sqlite3.connect(':memory:')
db.executescript("""pragma foreign_keys=on;
create table app_profiles(id text primary key,email text,control_number text,role text,active int);
create table app_sessions(token_hash text primary key,profile_id text,access_subject text,revoked_at text);
insert into app_profiles values('a','ricardo_mtzh@outlook.com',null,'owner',1),('s','test@univdep.edu.mx','28699','student',1);
insert into app_sessions values('admin','a','aid',null),('direct','s','sid',null);
"""+(root/'schema.sql').read_text()+(root/'profiles.sql').read_text())
db.execute("insert into rnid_profiles(profile_id,legacy_subject,subject,email) select id,'aid','subA',email from app_profiles where id='a'")
def run(i,*args):return db.execute(sql[i],args).fetchall()
def switch(key,new,target):return run(3,key,new,target,target,key,target)
assert run(0,'admin')
assert not switch('admin','wrong','student')
run(1,'subS','wrong@univdep.edu.mx','admin')
assert not run(2,'admin','subS','wrong@univdep.edu.mx')
run(1,'subS','test@univdep.edu.mx','admin')
assert run(2,'admin','subS','test@univdep.edu.mx')
assert not switch('direct','attack','admin')
assert switch('admin','school','student')
assert db.execute("select profile_id,access_subject from app_sessions where token_hash='school'").fetchone()==('s','sid')
assert not switch('admin','reuse','student')
db.execute("update app_profiles set active=0 where id='a'")
assert not switch('school','disabled','admin')
db.execute("update app_profiles set active=1 where id='a'")
assert switch('school','back','admin')
db.execute("update rnid_switch set issued=0")
assert not switch('back','expired','student')
print('PASS verified pair, isolation, rotation, restore, inactive and expired')
