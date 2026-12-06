const today=new Date().toISOString().slice(0,10);
export const productCategories=['Beverage','Food','Accessories','Jewellery'];
export function normalizePhoneNumber(value){const raw=String(value??'').trim();if(!raw)return '';const digits=raw.replace(/\D/g,'');if(!digits)return raw;if(raw.startsWith(String.fromCharCode(43)))return String.fromCharCode(43)+digits;if(digits.startsWith('00'))return `+${digits.slice(2)}`;if(digits.startsWith('60'))return `+${digits}`;if(digits.startsWith('0'))return `+60${digits.slice(1)}`;return `+60${digits}`}
export function nextSequentialId(prefix,records=[]){
  const aliases={ORD:['ORD','OR-','OR'],PROD:['PROD','PR-','PR'],CUS:['CUS','CU-','CU']}[prefix]||[prefix];
  let max=0;
  for(const record of records){
    const id=String(record?.id||'');
    const match=id.match(new RegExp(`^(?:${aliases.join('|')})0*(\\d+)$`,'i'));
    if(match)max=Math.max(max,Number(match[1]));
  }
  return `${prefix}${String(max+1).padStart(3,'0')}`;
}
export const seed={products:[{id:'PR-101',name:'Kopi O Premium',category:'Beverage',price:18.5,stock:42,min:15},{id:'PR-102',name:'Pandan Kaya (250g)',category:'Food',price:14,stock:8,min:10},{id:'PR-103',name:'Batik Gift Set',category:'Accessories',price:89,stock:17,min:5},{id:'PR-104',name:'Sarawak Pepper',category:'Food',price:22,stock:0,min:8},{id:'PR-105',name:'Teh Tarik Kit',category:'Beverage',price:32,stock:26,min:10}],customers:[{id:'CU-201',name:'Nur Aisyah Rahman',phone:'+60123456789',email:'aisyah@example.my',address:'12 Jalan Damai, Bangsar, 50490 Kuala Lumpur'},{id:'CU-202',name:'Lim Wei Jian',phone:'+60162345678',email:'weijian@example.my',address:'8 Jalan SS 15/4, 47500 Subang Jaya'},{id:'CU-203',name:'Kavitha Devi',phone:'+60178901234',email:'kavitha@example.my',address:'21 Jalan Ipoh, 51200 Kuala Lumpur'},{id:'CU-204',name:'Ahmad Firdaus',phone:'+60197654321',email:'firdaus@example.my',address:'5 Persiaran Meru, 41050 Klang'}],orders:[{id:'OR-3081',customer:'Nur Aisyah Rahman',product:'Kopi O Premium',qty:3,total:55.5,date:today,status:'Processing',payment:'Paid'},{id:'OR-3080',customer:'Lim Wei Jian',product:'Batik Gift Set',qty:1,total:89,date:today,status:'Pending',payment:'Unpaid'},{id:'OR-3079',customer:'Kavitha Devi',product:'Teh Tarik Kit',qty:2,total:64,date:today,status:'Completed',payment:'Paid'},{id:'OR-3078',customer:'Ahmad Firdaus',product:'Pandan Kaya (250g)',qty:4,total:56,date:today,status:'Pending',payment:'Paid'},{id:'OR-3077',customer:'Nur Aisyah Rahman',product:'Sarawak Pepper',qty:1,total:22,date:today,status:'Cancelled',payment:'Refunded'}]};
import { firebaseConfig } from './firebase.js';

const valid={products:x=>Array.isArray(x)&&x.every(v=>v&&typeof v.id==='string'&&typeof v.name==='string'&&Number.isFinite(Number(v.price))&&Number.isFinite(Number(v.stock))),customers:x=>Array.isArray(x)&&x.every(v=>v&&typeof v.id==='string'&&typeof v.name==='string'),orders:x=>Array.isArray(x)&&x.every(v=>v&&typeof v.id==='string'&&typeof v.customer==='string'&&Number.isFinite(Number(v.total)))};
const memory=new Map(),settingMemory=new Map(),queues=new Map();
const settingKeys={company:'meridian_company',profile:'meridian_profile',preferences:'meridian_preferences',stock_movements:'meridian_stock_movements'};
export const databaseState={mode:'connecting',pendingWrites:0,error:''};
let firestore=null,firestoreApi=null,initialized=false;
const clone=value=>structuredClone(value);
const localRead=(key,fallback)=>{try{const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw)}catch{return fallback}};
function announce(type,detail){if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(type,{detail}))}
function updateDatabaseState(mode,error=''){databaseState.mode=mode;databaseState.error=error;announce('meridian-db-status',{...databaseState})}
function reportWriteError(error){databaseState.pendingWrites=Math.max(0,databaseState.pendingWrites-1);databaseState.error=error?.message||'Firebase could not save the change.';announce('meridian-db-status',{...databaseState});announce('meridian-db-error',{message:databaseState.error})}
function withoutUndefined(value){return Object.fromEntries(Object.entries(value).filter(([,item])=>item!==undefined))}
function firstValue(record,keys){for(const key of keys){const value=record?.[key];if(value!==undefined&&value!==null&&value!=='')return value}}
function recordDate(value){if(value&&typeof value.toDate==='function')return value.toDate().toISOString().slice(0,10);if(value instanceof Date)return value.toISOString().slice(0,10);if(typeof value==='string'&&value)return value.slice(0,10);return value}
function normalizeRecord(collectionName,record){
  const item={...record};
  if(collectionName==='products'){
    item.name=firstValue(record,['name','productName','title'])||'';
    const category=String(firstValue(record,['category','productCategory'])||'Accessories');
    item.category=({beverages:'Beverage',beverage:'Beverage',pantry:'Food',food:'Food',gifts:'Accessories',accessories:'Accessories',jewellery:'Jewellery',jewelry:'Jewellery'})[category.toLowerCase()]||category;
    item.price=Number(firstValue(record,['price','unitPrice','sellingPrice','pricePerUnit'])??0);
    item.stock=Number(firstValue(record,['stock','stockQuantity','quantityInStock','availableStock'])??0);
    item.min=Number(firstValue(record,['min','minimumStock','minStock','reorderLevel'])??0);
  }
  if(collectionName==='customers'){
    item.name=firstValue(record,['name','customerName','fullName'])||'';
    item.phone=normalizePhoneNumber(firstValue(record,['phone','phoneNumber','mobile'])||'');
    item.email=firstValue(record,['email','emailAddress'])||'';
    item.address=firstValue(record,['address','deliveryAddress','shippingAddress'])||'';
  }
  if(collectionName==='orders'){
    item.customer=firstValue(record,['customer','customerName','customerFullName'])||'';
    item.product=firstValue(record,['product','productName','itemName'])||'';
    item.qty=Number(firstValue(record,['qty','quantity','itemQuantity'])??0);
    item.total=Number(firstValue(record,['total','totalAmount','amount','grandTotal'])??0);
    item.date=recordDate(firstValue(record,['date','orderDate','createdAt','timestamp']))||'';
    item.payment=firstValue(record,['payment','paymentStatus'])||'Unpaid';
    item.status=firstValue(record,['status','orderStatus'])||'Pending';
  }
  return item;
}
async function startFirestore(){
  const version='13.4.0';
  const [appSdk,dbSdk]=await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${version}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${version}/firebase-firestore.js`)
  ]);
  const app=appSdk.initializeApp(firebaseConfig);
  firestore=dbSdk.getFirestore(app);
  firestoreApi=dbSdk;
}
async function migrateLocalCollection(collectionName){
  const snapshot=await firestoreApi.getDocs(firestoreApi.collection(firestore,collectionName));
  if(!snapshot.empty)return snapshot.docs.map(item=>normalizeRecord(collectionName,{...item.data(),id:item.id}));
  const legacy=localRead('meridian_'+collectionName,null);
  const records=valid[collectionName](legacy)?legacy:[];
  if(records.length){
    const batch=firestoreApi.writeBatch(firestore);
    records.forEach(record=>batch.set(firestoreApi.doc(firestore,collectionName,String(record.id)),withoutUndefined(record)));
    await batch.commit();
  }
  return clone(records.map(record=>normalizeRecord(collectionName,record)));
}
async function loadSettings(){
  const ref=firestoreApi.collection(firestore,'settings');
  const snapshot=await firestoreApi.getDocs(ref);
  const cloudKeys=new Set(snapshot.docs.map(item=>item.id));
  for(const item of snapshot.docs)settingMemory.set(item.id,item.data().value);
  for(const [key,localKey] of Object.entries(settingKeys)){
    if(cloudKeys.has(key))continue;
    const legacy=localRead(localKey,null);
    if(legacy===null)continue;
    await firestoreApi.setDoc(firestoreApi.doc(firestore,'settings',key),{value:legacy});
    settingMemory.set(key,legacy);
  }
}
export async function initializeDatabase(){
  if(initialized)return databaseState;
  try{
    await startFirestore();
    for(const collectionName of Object.keys(seed))memory.set(collectionName,await migrateLocalCollection(collectionName));
    const customers=memory.get('customers'),products=memory.get('products');
    memory.set('orders',memory.get('orders').map(order=>{
      const customerRef=firstValue(order,['customerId','customerID','customer_id']);
      const productRef=firstValue(order,['productId','productID','product_id']);
      const customer=customers.find(item=>item.id===String(customerRef)||item.customerId===customerRef);
      const product=products.find(item=>item.id===String(productRef)||item.productId===productRef);
      return {...order,customer:order.customer||customer?.name||'',product:order.product||product?.name||''};
    }));
    await loadSettings();
    initialized=true;updateDatabaseState('firebase');
  }catch(error){
    for(const collectionName of Object.keys(seed)){
      const local=localRead('meridian_'+collectionName,null);
      memory.set(collectionName,valid[collectionName](local)?local.map(record=>normalizeRecord(collectionName,record)):clone(seed[collectionName]));
    }
    for(const [key,localKey] of Object.entries(settingKeys)){const local=localRead(localKey,null);if(local!==null)settingMemory.set(key,local)}
    initialized=true;updateDatabaseState('local',error?.message||'Firebase is not reachable.');
  }
  return databaseState;
}
export function db(collectionName){
  if(!Object.hasOwn(seed,collectionName))throw new Error(`Unknown data collection: ${collectionName}`);
  if(!memory.has(collectionName))memory.set(collectionName,clone(seed[collectionName]));
  return clone(memory.get(collectionName));
}
function enqueue(key,operation){
  const previous=queues.get(key)||Promise.resolve();
  const next=previous.catch(()=>{}).then(operation);
  queues.set(key,next);
  return next;
}
async function syncCollection(collectionName,before,after){
  const beforeMap=new Map(before.map(item=>[String(item.id),item]));
  const afterMap=new Map(after.map(item=>[String(item.id),item]));
  const batch=firestoreApi.writeBatch(firestore);let operations=0;
  for(const [id,item] of afterMap){
    const old=beforeMap.get(id);
    if(!old||JSON.stringify(old)!==JSON.stringify(item)){batch.set(firestoreApi.doc(firestore,collectionName,id),withoutUndefined(item));operations++}
  }
  for(const id of beforeMap.keys())if(!afterMap.has(id)){batch.delete(firestoreApi.doc(firestore,collectionName,id));operations++}
  if(operations>500)throw new Error(`Too many ${collectionName} changes for one Firestore batch.`);
  if(operations)await batch.commit();
}
export function save(collectionName,records){
  if(!Object.hasOwn(seed,collectionName)||!valid[collectionName](records))throw new TypeError(`Invalid ${collectionName} data; changes were not saved.`);
  const before=memory.has(collectionName)?clone(memory.get(collectionName)):[];
  const after=clone(records);memory.set(collectionName,after);
  try{localStorage.setItem('meridian_'+collectionName,JSON.stringify(after))}catch{}
  if(databaseState.mode==='firebase'&&firestore){
    databaseState.pendingWrites++;announce('meridian-db-status',{...databaseState});
    enqueue(collectionName,()=>syncCollection(collectionName,before,after)).then(()=>{databaseState.pendingWrites=Math.max(0,databaseState.pendingWrites-1);if(databaseState.pendingWrites===0)databaseState.error='';announce('meridian-db-status',{...databaseState})}).catch(reportWriteError);
  }
  return clone(after);
}
export function getSetting(key,fallback={}){
  if(settingMemory.has(key))return clone(settingMemory.get(key));
  const local=localRead(settingKeys[key]||`meridian_${key}`,fallback);return clone(local??fallback);
}
export function saveSetting(key,value){
  settingMemory.set(key,clone(value));
  try{localStorage.setItem(settingKeys[key]||`meridian_${key}`,JSON.stringify(value))}catch{}
  if(databaseState.mode==='firebase'&&firestore){
    databaseState.pendingWrites++;announce('meridian-db-status',{...databaseState});
    enqueue('settings:'+key,()=>firestoreApi.setDoc(firestoreApi.doc(firestore,'settings',key),{value})).then(()=>{databaseState.pendingWrites=Math.max(0,databaseState.pendingWrites-1);if(databaseState.pendingWrites===0)databaseState.error='';announce('meridian-db-status',{...databaseState})}).catch(reportWriteError);
  }
  return clone(value);
}
export async function getRecords(collectionName){
  if(!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(collectionName))throw new TypeError('Invalid Firestore collection name.');
  if(databaseState.mode!=='firebase'||!firestore)return [];
  const snapshot=await firestoreApi.getDocs(firestoreApi.collection(firestore,collectionName));
  return snapshot.docs.map(item=>({...item.data(),id:item.id}));
}
export function saveRecord(collectionName,id,value){
  if(databaseState.mode!=='firebase'||!firestore)return Promise.reject(new Error('Firebase is not connected.'));
  if(!/^[a-zA-Z][a-zA-Z0-9_-]*$/.test(collectionName)||!String(id))return Promise.reject(new TypeError('Invalid Firestore document reference.'));
  databaseState.pendingWrites++;announce('meridian-db-status',{...databaseState});
  return enqueue(`${collectionName}:${id}`,()=>firestoreApi.setDoc(firestoreApi.doc(firestore,collectionName,String(id)),withoutUndefined(value)))
    .then(()=>{databaseState.pendingWrites=Math.max(0,databaseState.pendingWrites-1);if(databaseState.pendingWrites===0)databaseState.error='';announce('meridian-db-status',{...databaseState});return clone(value)})
    .catch(error=>{reportWriteError(error);throw error});
}
export function deleteRecord(collectionName,id){
  if(databaseState.mode!=='firebase'||!firestore)return Promise.reject(new Error('Firebase is not connected.'));
  databaseState.pendingWrites++;announce('meridian-db-status',{...databaseState});
  return enqueue(`${collectionName}:${id}`,()=>firestoreApi.deleteDoc(firestoreApi.doc(firestore,collectionName,String(id))))
    .then(()=>{databaseState.pendingWrites=Math.max(0,databaseState.pendingWrites-1);if(databaseState.pendingWrites===0)databaseState.error='';announce('meridian-db-status',{...databaseState})})
    .catch(error=>{reportWriteError(error);throw error});
}
