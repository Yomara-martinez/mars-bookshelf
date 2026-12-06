const app=document.querySelector('#app');
let products=[],cart=JSON.parse(localStorage.getItem('marsCart')||'{}'),loggedIn=false,user=null,wishlist=[],pending=Promise.resolve();
const money=c=>'$'+(c/100).toFixed(2);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
async function api(path,method='GET',body){const r=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw Error(data.error);return data;}
function save(){if(user){const data=JSON.parse(JSON.stringify({cart,wishlist}));pending=pending.catch(()=>{}).then(()=>api('saved','PUT',data)).catch(e=>notice(e.message));}else{localStorage.setItem('marsCart',JSON.stringify(cart));localStorage.setItem('marsWishlist',JSON.stringify(wishlist));}document.querySelector('#cart-link').textContent=`Cart (${Object.values(cart).reduce((a,b)=>a+b,0)})`;}
function notice(message){const n=document.querySelector('#notice');if(n)n.textContent=message;else alert(message);}
function change(id,delta){const p=products.find(p=>p.id===id);const q=(cart[id]||0)+delta;if(q<=0)delete cart[id];else if(p&&q<=p.stock)cart[id]=q;save();if(location.hash==='#cart')showCart();else if(document.querySelector('#grid'))draw();}
function cover(p){let url='';try{const u=new URL(p.image_url,location.origin);if(['http:','https:'].includes(u.protocol)&&p.image_url)url=u.href;}catch{}return `<div class="cover">${url?`<img src="${esc(url)}" alt="${esc(p.name)} cover">`:`<div class="placeholder">${esc(p.name)}</div>`}</div>`;}
function showShop() {
    const featured = products.find(p => Number(p.id) === 2);

    app.innerHTML = `
        <section class="hero">
            <div class="hero-copy">
                <h1>Just one more chapter...</h1>
                <p>A collection of your favorite manga and Studio Ghibli stories, all in one place.</p>
                <button class="hero-button" id="explore">
                    Explore the collection
                </button>
            </div>

            <div class="hero-books">
                ${featured ? `
                    <a href="#book/${featured.id}">
                        ${cover(featured)}
                    </a>
                ` : ''}
            </div>
        </section>

        <section class="content" id="collection">
            <h2 class="collection-title">Our collection</h2>

            <div class="toolbar">
                <input id="search"
                    placeholder="Search books..."
                    aria-label="Search books">

                <select id="category" aria-label="Category">
                    <option>All</option>
                    ${[...new Set(products.map(p => p.category))]
                        .map(c => `<option>${esc(c)}</option>`)
                        .join('')}
                </select>

                <select id="sort" aria-label="Sort">
                    <option value="featured">Featured</option>
                    <option value="low">Price: low to high</option>
                    <option value="high">Price: high to low</option>
                    <option value="az">Name: A–Z</option>
                </select>
            </div>

            <div id="grid" class="grid"></div>
        </section>
    `;

    document.getElementById('explore').onclick = () => {
        document.getElementById('collection').scrollIntoView({
            behavior: 'smooth'
        });
    };

    for (const id of ['search', 'category', 'sort']) {
        document.getElementById(id).addEventListener('input', draw);
    }

    draw();
}

function draw(){const grid=document.querySelector('#grid');if(!grid)return;const search=document.querySelector('#search').value.toLowerCase(),cat=document.querySelector('#category').value,sort=document.querySelector('#sort').value;let list=products.filter(p=>p.name.toLowerCase().includes(search)&&(cat==='All'||p.category===cat));if(sort==='low')list.sort((a,b)=>a.price-b.price);if(sort==='high')list.sort((a,b)=>b.price-a.price);if(sort==='az')list.sort((a,b)=>a.name.localeCompare(b.name));grid.innerHTML=list.map(p=>`<article class="product"><a href="#book/${p.id}">${cover(p)}</a><div class="details"><small class="muted">${esc(p.category)}</small><h3><a href="#book/${p.id}">${esc(p.name)}</a></h3><p class="muted book-summary">${esc(p.description)}</p><a class="read-more" href="#book/${p.id}">Read more</a><b>${money(p.price)}</b><p class="stock">${p.stock} in stock</p><div class="product-actions"><button data-add="${p.id}" ${p.stock<=(cart[p.id]||0)?'disabled':''}>${p.stock===0?'Sold out':p.stock<=(cart[p.id]||0)?'Limit reached':'Add to cart'}</button><button class="wishlist-button ${wishlist.includes(p.id)?'is-saved':''}"
    data-heart="${p.id}"
    aria-label="${wishlist.includes(p.id)?'Remove from wishlist':'Save to wishlist'}"
    aria-pressed="${wishlist.includes(p.id)}"
    title="${wishlist.includes(p.id)?'Remove from wishlist':'Save to wishlist'}">
    <svg viewBox="0 0 24 24" width="21" height="21"
        fill="none" stroke="currentColor" stroke-width="1.6"
        stroke-linecap="round" stroke-linejoin="round"
        aria-hidden="true">
        <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
</button></div></div></article>`).join('')||'<p>No matching books.</p>';bindHearts(grid);grid.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>change(+b.dataset.add,1));}
function showCart(){let subtotal=0;const rows=Object.entries(cart).map(([id,q])=>{const p=products.find(p=>p.id===+id);if(!p)return `<div class="line">Unavailable item <button data-remove="${id}">Remove</button></div>`;subtotal+=p.price*q;return `<div class="line"><div><b>${esc(p.name)}</b><p>${money(p.price)} each · ${p.stock} available</p></div><div class="actions"><button data-minus="${id}">−</button>${q}<button data-plus="${id}" ${q>=p.stock?'disabled':''}>+</button><button class="secondary" data-later="${id}">Save for later</button><button class="secondary" data-remove="${id}">Remove</button></div></div>`;}).join('');const tax=Math.round(subtotal*8875/100000);app.innerHTML=`<section class="content"><h2>Your cart</h2>${rows||'<p>Your cart is empty.</p>'}<div class="totals"><p>Subtotal <b>${money(subtotal)}</b></p><p>Tax (8.875%) <b>${money(tax)}</b></p><p>Total <b>${money(subtotal+tax)}</b></p></div>${rows?'<h2>Checkout</h2><p>Enter your contact information to complete your order. No payment is collected at checkout.</p><form id="checkout"><label>Full name<input name="name" required></label><label>Email address<input name="email" type="email" required></label><button>Place order</button></form><p id="notice" role="status"></p>':''}<a href="#shop">← Continue shopping</a></section>`;for(const [attr,delta] of [['minus',-1],['plus',1]])app.querySelectorAll('[data-'+attr+']').forEach(b=>b.onclick=()=>change(+b.dataset[attr],delta));app.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{delete cart[b.dataset.remove];save();showCart()});app.querySelectorAll('[data-later]').forEach(b=>b.onclick=()=>{const id=+b.dataset.later;if(!wishlist.includes(id))wishlist.push(id);delete cart[id];save();showCart()});const form=document.querySelector('#checkout');if(form&&user){form.elements.name.value=user.name;form.elements.email.value=user.email;}if(form)form.onsubmit=async e=>{e.preventDefault();const button=form.querySelector('button');button.disabled=true;try{await pending;const data=Object.fromEntries(new FormData(form));const result=await api('orders','POST',{...data,items:Object.entries(cart).map(([id,quantity])=>({id:+id,quantity}))});cart={};save();app.innerHTML=`<section class="content"><h2>Order confirmed!</h2><p>Thank you for shopping at Mar's Bookshelf.</p><p>Order #${result.order.id} · ${money(result.order.total)}</p><p>Your order has been successfully placed.</p><a href="#shop">Return to shop</a></section>`;}catch(err){notice(err.message);button.disabled=false;}};}
function showAdmin(){app.innerHTML=`<section class="content"><h2>Admin dashboard</h2><p id="notice" role="status"></p>${loggedIn?`<button id="logout">Log out</button><h3>Add a product</h3><form id="add"><label>Title<input name="name" required></label><label>Description<textarea name="description" required></textarea></label><label>Category<input name="category" required></label><label>Price ($)<input name="price" type="number" min="0" step=".01" required></label><label>Stock<input name="stock" type="number" min="0" required></label><label>Cover image URL<input name="image_url" type="url"></label><button>Add product</button></form><h3>Inventory</h3>${products.map(p=>`<div class="line"><b>${esc(p.name)}</b><div class="actions"><input aria-label="Stock" id="stock-${p.id}" type="number" min="0" value="${p.stock}" style="width:90px"><button data-update="${p.id}">Update stock</button><button class="secondary" data-delete="${p.id}">Remove</button></div></div>`).join('')}`:'<form id="login"><label>Admin password<input name="password" type="password" required></label><button>Log in</button></form>'}</section>`;if(!loggedIn){document.querySelector('#login').onsubmit=async e=>{e.preventDefault();try{await api('login','POST',Object.fromEntries(new FormData(e.target)));loggedIn=true;user=null;cart={};wishlist=[];updateNav();showAdmin();}catch(err){notice(err.message)}};return;}document.querySelector('#logout').onclick=async()=>{await api('logout','POST');loggedIn=false;showAdmin()};document.querySelector('#add').onsubmit=async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));d.price=Math.round(Number(d.price)*100);d.stock=Number(d.stock);try{await api('products','POST',d);await render();notice('Product added');}catch(err){notice(err.message)}};app.querySelectorAll('[data-update]').forEach(b=>b.onclick=async()=>{try{await api('products/'+b.dataset.update,'PATCH',{stock:Number(document.querySelector('#stock-'+b.dataset.update).value)});await render();notice('Stock updated');}catch(err){notice(err.message)}});app.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('Remove this product?'))return;try{await api('products/'+b.dataset.delete,'DELETE');await render();notice('Product removed');}catch(err){notice(err.message)}});}
async function render(){try{products=await api('products');updateNav();if(location.hash==='#cart')showCart();else if(location.hash==='#admin')showAdmin();else if(location.hash==='#wishlist')showWishlist();else if(location.hash==='#account')await showAccount();else if(location.hash.startsWith('#book/'))showBook(+location.hash.split('/')[1]);else showShop();}catch(e){app.textContent=e.message;}}
window.addEventListener('hashchange',render);init();
function updateNav(){document.querySelector('#cart-link').textContent=`Cart (${Object.values(cart).reduce((a,b)=>a+b,0)})`;document.querySelector('#account-link').textContent=user?'My account':'Log in';}
async function init(){try{const me=await api('me');user=me.user;loggedIn=me.admin;if(user){const saved=await api('saved');cart=saved.cart;wishlist=saved.wishlist;}else wishlist=JSON.parse(localStorage.getItem('marsWishlist')||'[]');await render();}catch(e){app.textContent=e.message;}}
function bindHearts(root){root.querySelectorAll('[data-heart]').forEach(b=>b.onclick=()=>{const id=+b.dataset.heart;wishlist=wishlist.includes(id)?wishlist.filter(x=>x!==id):[...wishlist,id];save();if(location.hash==='#wishlist')showWishlist();else if(location.hash.startsWith('#book/'))showBook(id);else if(document.querySelector('#grid'))draw();});}
function showBook(id){const p=products.find(x=>x.id===id);if(!p){app.textContent='Book unavailable';return;}app.innerHTML=`<section class="content"><a href="#shop">← Back to collection</a><div class="book-detail">${cover(p)}<div><small>${esc(p.category)}</small><h1>${esc(p.name)}</h1><p>${esc(p.description)}</p><h2>${money(p.price)}</h2><p>${p.stock} in stock</p><button id="buy" ${p.stock<=(cart[id]||0)?'disabled':''}>Add to cart</button> <button class="secondary" data-heart="${id}">${wishlist.includes(id)?'♥ Saved':'♡ Save to wishlist'}</button><p id="notice"></p><a href="#cart">View cart</a></div></div></section>`;bindHearts(app);app.querySelector('#buy').onclick=()=>{change(id,1);showBook(id);notice('Added to cart');};}
function showWishlist(){app.innerHTML=`<section class="content"><h2>My wishlist</h2><p>${user?'Saved to your account':'Log in to save your wishlist across devices.'}</p>${wishlist.map(id=>{const p=products.find(x=>x.id===id);return p?`<div class="line"><a href="#book/${id}">${esc(p.name)}</a><div class="actions">${money(p.price)} <button data-move="${id}" ${p.stock<=(cart[id]||0)?'disabled':''}>Move to cart</button><button class="secondary" data-heart="${id}">♥ Remove</button></div></div>`:'';}).join('')||'<p>No saved books yet.</p>'}<a href="#shop">Continue shopping</a></section>`;bindHearts(app);app.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{const id=+b.dataset.move;cart[id]=(cart[id]||0)+1;wishlist=wishlist.filter(x=>x!==id);save();showWishlist();});}
async function showAccount(register=false){if(user){const orders=await api('my-orders');app.innerHTML=`<section class="content"><h2>Welcome, ${esc(user.name)}</h2><p>${esc(user.email)}</p><a href="#wishlist">My wishlist</a> · <a href="#cart">My cart</a><h3>Order history</h3>${orders.map(o=>`<p>Order #${o.id} — ${money(o.total)} — ${new Date(o.created_at).toLocaleDateString()}</p>`).join('')||'<p>No orders yet.</p>'}<button id="customer-logout">Log out</button></section>`;app.querySelector('#customer-logout').onclick=async()=>{await pending;await api('logout','POST');user=null;loggedIn=false;cart={};wishlist=[];save();updateNav();showAccount();};return;}app.innerHTML=`<section class="content"><h2>${register?'Create account':'Log in'}</h2><form id="customer-form">${register?'<label>Full name<input name="name" required></label>':''}<label>Email address<input name="email" type="email" required></label><label>Password<input name="password" type="password" minlength="8" required></label><button>${register?'Register':'Log in'}</button></form><button class="secondary" id="switch">${register?'Already registered? Log in':'Create an account'}</button><p id="notice"></p></section>`;app.querySelector('#switch').onclick=()=>showAccount(!register);app.querySelector('#customer-form').onsubmit=async e=>{e.preventDefault();try{const guestCart=cart,guestWishlist=wishlist;user=await api(register?'register':'customer-login','POST',Object.fromEntries(new FormData(e.target)));loggedIn=false;const saved=await api('saved');cart={...saved.cart};for(const [id,q] of Object.entries(guestCart)){const p=products.find(x=>x.id===+id);if(p&&p.stock)cart[id]=Math.min(100,p.stock,(cart[id]||0)+q);}wishlist=[...new Set([...saved.wishlist,...guestWishlist])];localStorage.removeItem('marsCart');localStorage.removeItem('marsWishlist');save();updateNav();showAccount();}catch(err){
    const form = app.querySelector('#customer-form');
    if (!form) return;

    const email = form.querySelector('[name="email"]');
    const duplicate = register &&
        /email.*(already|exists|registered|in use|taken)|duplicate|already.*email/i.test(err.message);

    let alert = form.querySelector('.account-alert');

    if (!alert) {
        alert = document.createElement('div');
        alert.className = 'account-alert';
        alert.setAttribute('role', 'alert');
        form.prepend(alert);
    }

    alert.textContent = duplicate
        ? 'Email already in use. Please log in or use a different email address.'
        : err.message;

    if (duplicate && email) {
        email.classList.add('input-error');
        email.setAttribute('aria-invalid', 'true');
        email.focus();

        email.addEventListener('input', () => {
            email.classList.remove('input-error');
            email.removeAttribute('aria-invalid');
            alert.remove();
        }, {once: true});
    }
}};}
