export type PortalRole='SUPER_ADMIN'|'ADMIN'|'FINANCE_MANAGER'|'BLOOD_MANAGER'|'STAFF'|'VOLUNTEER'|'DONOR';
const access:Record<string,PortalRole[]>={admin:['SUPER_ADMIN','ADMIN'],donor:['DONOR'],staff:['STAFF','BLOOD_MANAGER','FINANCE_MANAGER'],volunteer:['VOLUNTEER']};
export function canAccessPortal(portal:string,role:PortalRole):boolean{return (access[portal]||[]).includes(role)||role==='SUPER_ADMIN';}
