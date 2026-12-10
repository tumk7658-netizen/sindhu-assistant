import * as SecureStore from "expo-secure-store";
export type PhoneAction = "app.open"|"whatsapp.draft"|"youtube.search"|"torch.toggle"|"airplane.settings"|"phone.dial";
const KEY="xasi.phone.action-consents.v1";
type ConsentRecord={action:PhoneAction;enabled:boolean;updatedAt:number};
async function read():Promise<ConsentRecord[]>{try{return JSON.parse((await SecureStore.getItemAsync(KEY))||"[]") as string;}catch{return[];}}
export async function getActionConsents(){return read();}
export async function isActionApproved(action:PhoneAction){return (await read()).some(x=>x.action===action&&x.enabled);}
export async function setActionApproval(action:PhoneAction,enabled:boolean){const rows=await read();const next=[...rows.filter(x=>x.action!==action),{action,enabled,updatedAt:Date.now()}];await SecureStore.setItemAsync(KEY,JSON.stringify(next));return next;}
export async function clearActionApprovals(){await SecureStore.deleteItemAsync(KEY);}
