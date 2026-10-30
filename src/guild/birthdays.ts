import {portalClient} from '../portal/server';
export type BirthdayPerson={id:string;slug:string;name:string;md:string};
export type BirthdayData={today:BirthdayPerson[];people:BirthdayPerson[];day:string};
export async function birthdayData(request:Request){const client=portalClient(request);try{return client?await client.send<BirthdayData>('/api/dc/birthdays',{method:'GET'}):null;}catch{return null;}}
export type Wish={id:string;recipient:string;author:string;year:number;body:string;created:string};
