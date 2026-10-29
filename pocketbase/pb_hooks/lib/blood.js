// Dates are server-side Brasília dates; the interval controls XP, not medical eligibility.
function nextBloodDay(day) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day))return '';
  const [y,m,d]=day.split('-').map(Number),target=new Date(Date.UTC(y,m-1+3,1));
  const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
  target.setUTCDate(Math.min(d,last));return target.toISOString().slice(0,10);
}
module.exports={nextBloodDay};
