// Test-only API boundary, reachable by real restarted child processes. No production fallback.
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:http';
import type {Traveler} from '../../shared/ticket.ts';
const tickets=new Map<string,{traveler:Traveler;secret:string;expires:number}>(),connections=new Map<string,string>();
export function fixtureRedeem(ticket:string){
 const entry=tickets.get(ticket);
 if(!entry||entry.expires<=Date.now())return null;
 tickets.delete(ticket);const connection=randomBytes(32).toString('base64url');connections.set(connection,entry.traveler.id);
 return {traveler:{...entry.traveler,characterId:entry.traveler.characterId||'galdrim'},connection};
}
const backend=createServer(async(req,res)=>{
 res.setHeader('Content-Type','application/json');res.setHeader('Connection','close');
 if(req.url?.endsWith('/internal/tavern/redeem')){let raw='';for await(const chunk of req)raw+=chunk;const result=fixtureRedeem(JSON.parse(raw).ticket);res.statusCode=result?200:401;res.end(JSON.stringify(result??{error:'Invalid ticket'}));return;}
 res.statusCode=404;res.end('{}');
});
await new Promise<void>(resolve=>backend.listen(0,'127.0.0.1',resolve));backend.unref();
process.env.GUILD_API_BASE_URL='http://127.0.0.1:'+(backend.address() as {port:number}).port+'/v1/guild';
export function fixtureTicket(traveler:Traveler,secret:string,now=Date.now()){const ticket=randomBytes(32).toString('base64url');tickets.set(ticket,{traveler,secret,expires:now+60000});return ticket;}
export const fixtureConnectionMember=(connection:string)=>connections.get(connection);
