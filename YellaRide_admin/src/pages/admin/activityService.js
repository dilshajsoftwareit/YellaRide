export const ADMIN_ACTIVITY_KEY='yellaride_admin_activity_v1';
export function recordAdminActivity(event,module='System',actor='Admin User',details='',workspace='admin',status='Success'){
 const entry={id:'AUD-'+Date.now()+'-'+Math.random().toString(36).slice(2,6),event,module,actor,role:'ADMIN',workspace,time:new Date().toISOString(),details,status};
 try{const old=JSON.parse(localStorage.getItem(ADMIN_ACTIVITY_KEY)||'[]');localStorage.setItem(ADMIN_ACTIVITY_KEY,JSON.stringify([entry,...old].slice(0,500)));window.dispatchEvent(new Event('yellaride:admin-activity'))}catch(e){console.warn('Activity log could not be saved',e)}
 return entry;
}
