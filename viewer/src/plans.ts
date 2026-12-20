// Resolve the sheet before loading its site, walls or furniture defaults.
export const options = [
  {id:'placement', sheet:2, label:'Alternate placement', date:'13 Dec'},
  {id:'kitchen', sheet:0, label:'East corner · Kitchen', date:'13 Dec'},
  {id:'living', sheet:1, label:'East corner · Living', date:'13 Dec'},
  {id:'north', sheet:4, label:'North entry', date:'26 Nov'},
  {id:'east', sheet:3, label:'East entry', date:'19 Nov'},
] as const;
export const planChoices=[
  {id:'main',sheet:6,label:'26-20 Main',date:'18 Dec'},
  options[0],
  {id:'north-tv',sheet:5,label:'North · TV wall',date:'16 Dec'},
  {id:'cinema',label:'North · Glass & cinema',date:'Study'},
  {id:'central',label:'North · Entry dining',date:'Study'},
  ...options.slice(1),{id:'sketch',label:'North · Recessed entry',date:'Sketch'}] as const;
export const selection=new URLSearchParams(typeof window==='undefined'?'':window.location.search);
export const selectedPlan=planChoices.find(o=>o.id===selection.get('plan'))??planChoices[0];
export const mainPlan=selectedPlan.id==='main';
