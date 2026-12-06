// Backend adapter: set this URL and replace local demo implementations during integration.
export const API_BASE_URL='';
import {db,save} from './data.js?v=20261206-phonefmt2';
export async function getDashboardData(){return {orders:db('orders'),products:db('products')}}
export async function recognizeWhatsAppMessage(){throw new Error('AI recognition is reserved for future integration.')}
export async function getOrders(){return db('orders')} export async function createOrder(x){let a=db('orders');a.unshift(x);save('orders',a);return x} export async function updateOrder(id,x){let a=db('orders').map(v=>v.id===id?{...v,...x}:v);save('orders',a);return a.find(v=>v.id===id)} export async function deleteOrder(id){save('orders',db('orders').filter(x=>x.id!==id))}
export async function getProducts(){return db('products')} export async function createProduct(x){let a=db('products');a.push(x);save('products',a)} export async function updateProduct(id,x){save('products',db('products').map(v=>v.id===id?{...v,...x}:v))} export async function deleteProduct(id){save('products',db('products').filter(x=>x.id!==id))}
export async function getSalesData(){return db('orders')} export async function getCustomers(){return db('customers')}
