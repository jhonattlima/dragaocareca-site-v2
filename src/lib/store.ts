import { GuildApiClient, GuildApiError, canonicalGuildUrl, type GuildRecord } from './guild-api.ts';
import { backendClient } from './pocketbase';
import { parseEntry } from './entry-parse';
import type { Game, MemberEntry } from './types';
function entry(row:GuildRecord):MemberEntry{
  const parsed=parseEntry({name:row.name,games:row.games});if('error'in parsed)throw new Error(parsed.error);
  return {id:row.legacy_id||row.id,name:parsed.name,games:parsed.games,photo:canonicalGuildUrl(row.photo_url)||null,createdAt:row.legacy_created_at||row.created_at};
}
async function find(client:GuildApiClient,id:string){try{return await client.send<GuildRecord>('/top5/'+encodeURIComponent(id));}catch(error){if(error instanceof GuildApiError&&error.status===404)return null;throw error;}}
export async function listEntries(client=backendClient()):Promise<MemberEntry[]>{
  if(!client)return [];
  const items:MemberEntry[]=[];
  for(let offset=0;offset<10000;offset+=100){const result=await client.send<{items:GuildRecord[]}>(`/top5?limit=100&offset=${offset}`);items.push(...result.items.map(entry));if(result.items.length<100)return items.sort((a,b)=>Date.parse(b.createdAt)-Date.parse(a.createdAt));}
  throw new GuildApiError(502,{code:'pagination_limit'});
}
export async function getEntry(id:string,client=backendClient()):Promise<MemberEntry|null>{if(!client)return null;const row=await find(client,id);return row?entry(row):null;}
export function entryValues(input:{name:string;photo?:string|null;games:Game[]}){
  const values:Record<string,unknown>={name:input.name.trim(),games:input.games};
  if(!input.photo){values.photo_file_id=null;values.photo_url='';}
  else if(input.photo.startsWith('data:image/')){const match=input.photo.match(/^data:(image\/(jpeg|png|webp));base64,(.*)$/s);if(!match)throw new Error('Retrato inválido.');values.photo=new File([Buffer.from(match[3]!,'base64')],`retrato.${match[2]==='jpeg'?'jpg':match[2]}`,{type:match[1]});}
  else if(!input.photo.startsWith('/api/media/dc_entries/'))values.photo_url=input.photo;
  return values;
}
async function payload(input:Parameters<typeof entryValues>[0],client:GuildApiClient){
  const values=entryValues(input);
  if(values.photo instanceof File){const form=new FormData();form.set('file',values.photo);form.set('purpose','top5');const result=await client.send<{id:string}>('/files/upload',{method:'POST',body:form});values.photo_file_id=result.id;delete values.photo;}
  return values;
}
export async function addEntry(input:Parameters<typeof entryValues>[0],client:GuildApiClient):Promise<MemberEntry>{return entry(await client.send<GuildRecord>('/top5',{method:'POST',body:await payload(input,client)}));}
export async function updateEntry(id:string,input:Parameters<typeof entryValues>[0],client:GuildApiClient):Promise<MemberEntry|null>{const row=await find(client,id);return row?entry(await client.send<GuildRecord>('/top5/'+encodeURIComponent(row.id),{method:'PATCH',body:await payload(input,client)})):null;}
export async function deleteEntry(id:string,client:GuildApiClient):Promise<boolean>{const row=await find(client,id);if(!row)return false;await client.send('/top5/'+encodeURIComponent(row.id),{method:'DELETE'});return true;}
