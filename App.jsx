import React, { useMemo, useState, useEffect } from 'react'

const DEFAULT_PANTRY = [
  { name: 'Eggs', inStock: true, unit: 'pcs', qty: 6, category: 'Protein', exp: '' },
  { name: 'Rice', inStock: true, unit: 'g', qty: 500, category: 'Grains', exp: '' },
  { name: 'Garlic', inStock: true, unit: 'cloves', qty: 4, category: 'Produce', exp: '' },
  { name: 'Onion', inStock: true, unit: 'pcs', qty: 2, category: 'Produce', exp: '' },
  { name: 'Chili', inStock: true, unit: 'pcs', qty: 3, category: 'Produce', exp: '' },
  { name: 'Soy Sauce', inStock: true, unit: 'tbsp', qty: 4, category: 'Condiments', exp: '' },
  { name: 'Oil', inStock: true, unit: 'tbsp', qty: 10, category: 'Condiments', exp: '' },
  { name: 'Salt', inStock: true, unit: 'tsp', qty: 10, category: 'Condiments', exp: '' },
]

const RECIPES = [
  { id:'nasi-goreng', name:'Nasi Goreng (Fried Rice)', cuisine:'Indonesian', tags:['halal','quick'], baseServings:2, ingredients:[
    {name:'Rice',qty:300,unit:'g'},{name:'Eggs',qty:2,unit:'pcs'},{name:'Garlic',qty:2,unit:'cloves'},{name:'Onion',qty:0.5,unit:'pcs'},{name:'Soy Sauce',qty:2,unit:'tbsp'},{name:'Chili',qty:1,unit:'pcs'},{name:'Oil',qty:1,unit:'tbsp'},{name:'Salt',qty:0.5,unit:'tsp'}]},
  { id:'tahu-orak-arik', name:'Tahu Orak Arik', cuisine:'Indonesian', tags:['vegetarian','vegan','halal','quick'], baseServings:2, ingredients:[
    {name:'Tofu',qty:250,unit:'g'},{name:'Garlic',qty:2,unit:'cloves'},{name:'Onion',qty:0.5,unit:'pcs'},{name:'Chili',qty:1,unit:'pcs'},{name:'Salt',qty:0.5,unit:'tsp'},{name:'Oil',qty:1,unit:'tbsp'}]},
  { id:'aglio-olio', name:'Spaghetti Aglio e Olio', cuisine:'Italian', tags:['vegetarian','quick'], baseServings:2, ingredients:[
    {name:'Spaghetti',qty:200,unit:'g'},{name:'Garlic',qty:3,unit:'cloves'},{name:'Oil',qty:3,unit:'tbsp'},{name:'Salt',qty:0.5,unit:'tsp'},{name:'Chili',qty:0.5,unit:'pcs'}]},
  { id:'tamagoyaki', name:'Tamagoyaki', cuisine:'Japanese', tags:['quick'], baseServings:2, ingredients:[
    {name:'Eggs',qty:4,unit:'pcs'},{name:'Salt',qty:0.25,unit:'tsp'},{name:'Oil',qty:1,unit:'tbsp'}]},
]

const DIET_OPTIONS = [ {id:'halal',label:'Halal'},{id:'vegetarian',label:'Vegetarian'},{id:'vegan',label:'Vegan'} ]

function useLocalStorage(key, initial){
  const [v,setV]=useState(()=>{try{const x=localStorage.getItem(key);return x?JSON.parse(x):initial}catch{return initial}})
  useEffect(()=>{try{localStorage.setItem(key,JSON.stringify(v))}catch{}},[key,v])
  return [v,setV]
}

const scale=(ings, base, serv)=>ings.map(i=>({...i, qty:+(i.qty*(serv/base)).toFixed(2)}))
const daysUntil=s=>{if(!s) return Infinity; const d=new Date(s); if(isNaN(d)) return Infinity; return (d-new Date())/86400000}

function score(pantry, recipe, prefs){
  if(prefs.cuisines.length && !prefs.cuisines.includes(recipe.cuisine)) return {score:0, missing:recipe.ingredients.map(i=>i.name)}
  if(prefs.dietary.length && !prefs.dietary.every(tag=>recipe.tags?.includes(tag))) return {score:0, missing:recipe.ingredients.map(i=>i.name)}
  const A=new Set(prefs.allergies.map(x=>x.toLowerCase()));
  const D=new Set(prefs.dislikes.map(x=>x.toLowerCase()));
  for(const ing of recipe.ingredients){ const n=ing.name.toLowerCase(); if(A.has(n)||D.has(n)) return {score:0, missing:recipe.ingredients.map(i=>i.name)} }
  const map=new Map(pantry.filter(p=>p.inStock).map(p=>[p.name.toLowerCase(),p]))
  let m=0; const missing=[]; let bonus=0
  for(const req of recipe.ingredients){
    const have=map.get(req.name.toLowerCase()); const rq=req.qty*(prefs.servings/recipe.baseServings)
    if(have && have.unit===req.unit && have.qty>=rq){ m+=1; if(daysUntil(have.exp)<=3) bonus+=0.1 }
    else if(have && have.unit!==req.unit){ m+=0.5; missing.push(req.name+' (unit mismatch)') }
    else if(have){ m+=0.8; missing.push(`${req.name} (+${Math.max(0,(rq-have.qty)).toFixed(0)} ${req.unit})`) }
    else missing.push(req.name)
  }
  return {score:m/recipe.ingredients.length+bonus, missing}
}

export default function App(){
  const [pantry,setPantry]=useLocalStorage('pc_pantry',DEFAULT_PANTRY)
  const [prefs,setPrefs]=useLocalStorage('pc_prefs',{ servings:2,dietary:['halal'],allergies:[],dislikes:[],showNearMiss:true,nearMissTolerance:2,cuisines:[] })
  const [favorites,setFavorites]=useLocalStorage('pc_favorites',[])
  const [history,setHistory]=useLocalStorage('pc_history',[])
  const [custom,setCustom]=useLocalStorage('pc_custom',{}) // id -> {ingredients}
  const [shopping,setShopping]=useLocalStorage('pc_shopping',[])

  const [newItem,setNewItem]=useState({name:'',qty:'',unit:'',category:'',exp:''})
  const [query,setQuery]=useState('')

  const cuisinesAll=useMemo(()=>Array.from(new Set(RECIPES.map(r=>r.cuisine))).sort(),[])

  const addItem=()=>{
    const name=newItem.name.trim(); if(!name) return;
    if(pantry.some(p=>p.name.toLowerCase()===name.toLowerCase())){
      setPantry(prev=>prev.map(p=>p.name.toLowerCase()===name.toLowerCase()?{...p,inStock:true,qty:Number(newItem.qty)||p.qty,unit:newItem.unit||p.unit,category:newItem.category||p.category,exp:newItem.exp||p.exp}:p))
    }else{
      setPantry(prev=>[...prev,{name:cap(name),inStock:true,qty:Number(newItem.qty)||1,unit:newItem.unit||'pcs',category:newItem.category||'Other',exp:newItem.exp||''}])
    }
    setNewItem({name:'',qty:'',unit:'',category:'',exp:''})
  }
  const rmItem=name=>setPantry(prev=>prev.filter(p=>p.name!==name))
  const toggle=name=>setPantry(prev=>prev.map(p=>p.name===name?{...p,inStock:!p.inStock}:p))
  const upd=(name,field,val)=>setPantry(prev=>prev.map(p=>p.name===name?{...p,[field]:val}:p))

  let list=useMemo(()=>{
    let L=RECIPES.map(r=>({...r}))
    L=L.map(r=>custom[r.id]?.ingredients?{...r,ingredients:custom[r.id].ingredients}:r)
    if(query.trim()){const q=query.toLowerCase(); L=L.filter(r=>r.name.toLowerCase().includes(q)||r.cuisine.toLowerCase().includes(q)||(r.tags||[]).some(t=>t.includes(q)))}
    return L.map(r=>({...r,_match:score(pantry,r,prefs),_fav:favorites.includes(r.id)}))
      .filter(r=>{const miss=r._match.missing.filter(m=>!m.toLowerCase().includes('unit mismatch')).length; return miss===0 || (prefs.showNearMiss && miss>0 && miss<=prefs.nearMissTolerance)})
      .sort((a,b)=> (b._fav===a._fav? b._match.score-a._match.score : b._fav-a._fav))
  },[pantry,prefs,query,custom,favorites])

  const addMissing=r=>{
    const scaled=scale(r.ingredients,r.baseServings,prefs.servings)
    const items=scaled.filter(i=>!pantry.find(p=>p.inStock && p.name.toLowerCase()===i.name.toLowerCase() && p.unit===i.unit && p.qty>=i.qty))
      .map(i=>({name:i.name,qty:i.qty,unit:i.unit}))
    if(items.length) setShopping(prev=>merge(prev,items))
  }

  const logCook=(r,serv,deduct)=>{
    setHistory(h=>[{id:r.id,name:r.name,servings:serv,dateISO:new Date().toISOString()},...h].slice(0,200))
    if(deduct){
      const scaled=scale(r.ingredients,r.baseServings,serv)
      setPantry(prev=>prev.map(p=>{const need=scaled.find(i=>i.name.toLowerCase()===p.name.toLowerCase() && i.unit===p.unit); if(!need) return p; const qty=Math.max(0,+(p.qty-need.qty).toFixed(2)); return {...p,qty,inStock:qty>0?p.inStock:false}}))
    }
  }

  const toggleFav=id=>setFavorites(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id])

  const [editId,setEditId]=useState(null)
  const [deduct,setDeduct]=useState(true)

  return (
    <div className="wrap">
      <header className="row" style={{alignItems:'center',justifyContent:'space-between'}}>
        <div>
          <h1>PantryChef <span className="badge">PWA</span></h1>
          <div className="small muted">Add to Home Screen → works offline</div>
        </div>
        <div className="row">
          <button className="btn ghost" onClick={()=>setPrefs(p=>({...p,servings:Math.max(1,p.servings-1)}))}>-</button>
          <div className="pill">Servings: <b>{prefs.servings}</b></div>
          <button className="btn ghost" onClick={()=>setPrefs(p=>({...p,servings:Math.min(12,p.servings+1)}))}>+</button>
        </div>
      </header>

      <div className="grid grid-5" style={{marginTop:12}}>
        <section className="card">
          <div className="row" style={{justifyContent:'space-between',alignItems:'center'}}>
            <h3 style={{margin:0}}>Pantry</h3>
            <button className="btn ghost" onClick={()=>confirm('Clear ALL pantry items?')&&setPantry([])}>Clear</button>
          </div>
          <div className="row" style={{marginTop:8}}>
            <input placeholder="Ingredient" value={newItem.name} onChange={e=>setNewItem({...newItem,name:e.target.value})}/>
            <input placeholder="Qty" value={newItem.qty} onChange={e=>setNewItem({...newItem,qty:e.target.value})} style={{width:90}}/>
            <input placeholder="Unit" value={newItem.unit} onChange={e=>setNewItem({...newItem,unit:e.target.value})} style={{width:110}}/>
            <input placeholder="Category" value={newItem.category} onChange={e=>setNewItem({...newItem,category:e.target.value})} style={{width:120}}/>
            <input type="date" value={newItem.exp} onChange={e=>setNewItem({...newItem,exp:e.target.value})} style={{width:150}}/>
            <button className="btn" onClick={addItem}>Add</button>
          </div>
          <div className="list" style={{marginTop:8}}>
            {pantry.map(p=> (
              <div key={p.name} className="item">
                <div className="right">
                  <input type="checkbox" checked={p.inStock} onChange={()=>toggle(p.name)}/>
                  <div>
                    <div style={{display:'flex',gap:8,alignItems:'center'}}>
                      <b>{p.name}</b>
                      {!p.inStock && <span className="badge">out</span>}
                      {daysUntil(p.exp)<=3 && <span className="badge" style={{background:'#7f1d1d',borderColor:'#ef4444'}}>expiring soon</span>}
                    </div>
                    <div className="small muted">{p.category} {p.exp && `• ${p.exp}`}</div>
                  </div>
                </div>
                <div className="right">
                  <input value={p.qty} onChange={e=>upd(p.name,'qty',Number(e.target.value)||0)} style={{width:70}}/>
                  <input value={p.unit} onChange={e=>upd(p.name,'unit',e.target.value)} style={{width:70}}/>
                  <button className="btn ghost" onClick={()=>rmItem(p.name)}>✕</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="row" style={{alignItems:'center',justifyContent:'space-between'}}>
            <h3 style={{margin:0}}>Recipes</h3>
            <input placeholder="Search recipe, tag, or cuisine" value={query} onChange={e=>setQuery(e.target.value)} style={{maxWidth:260}}/>
          </div>

          <div className="row" style={{marginTop:8,flexWrap:'wrap'}}>
            {cuisinesAll.map(c=> (
              <button key={c} className="pill" onClick={()=>setPrefs(p=>({...p,cuisines:p.cuisines.includes(c)?p.cuisines.filter(x=>x!==c):[...p.cuisines,c]}))} style={{background:prefs.cuisines.includes(c)?'#0ea5e9':'transparent'}}>{c}</button>
            ))}
          </div>

          <div className="row" style={{marginTop:8,flexWrap:'wrap'}}>
            {DIET_OPTIONS.map(opt=> (
              <button key={opt.id} className="pill" onClick={()=>setPrefs(p=>({...p,dietary:p.dietary.includes(opt.id)?p.dietary.filter(x=>x!==opt.id):[...p.dietary,opt.id]}))} style={{background:prefs.dietary.includes(opt.id)?'#0ea5e9':'transparent'}}>{opt.label}</button>
            ))}
          </div>

          <div className="grid" style={{marginTop:12}}>
            {list.length===0 and <div className="small muted">No matches. Try enabling near-miss or add more pantry items.</div>}
            {list.map(r=> (
              <div key={r.id} className="item" style={{alignItems:'flex-start'}}>
                <div>
                  <div className="row" style={{alignItems:'center',gap:8}}>
                    <b>{r.name}</b>
                    <button className={`btn ghost heart ${favorites.includes(r.id)?'fav':''}`} onClick={()=>toggleFav(r.id)} title="Favorite">❤</button>
                  </div>
                  <div className="small muted">{r.cuisine} • {r.tags?.join(', ')}</div>
                  <div className="small" style={{marginTop:6}}>Match: <b>{Math.round(Math.min(100,Math.max(0,r._match.score*100)))}%</b> {r._match.missing.length>0 && <span className="muted"> • Missing: {r._match.missing.join(', ')}</span>}</div>
                </div>
                <div className="right">
                  <button className="btn ghost" onClick={()=>addMissing(r)}>Add missing</button>
                  <button className="btn" onClick={()=>setEditId(r.id)}>View</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {editId && <RecipeModal
        recipe={(list.find(x=>x.id===editId)||RECIPES.find(x=>x.id===editId))}
        servings={prefs.servings}
        onClose={()=>setEditId(null)}
        onAddMissing={()=>addMissing(list.find(x=>x.id===editId)||RECIPES.find(x=>x.id===editId))}
        onCook={ded=>{const r=list.find(x=>x.id===editId)||RECIPES.find(x=>x.id===editId); logCook(r,prefs.servings,ded)}}
        pantry={pantry}
        custom={custom[editId]}
        saveCustom={ing=>setCustom(c=>({...c,[editId]:{ingredients:ing}}))}
        deduct={deduct}
        setDeduct={setDeduct}
      />}

      <section className="card" style={{marginTop:12}}>
        <div className="row" style={{alignItems:'center',justifyContent:'space-between'}}>
          <h3 style={{margin:0}}>Shopping List</h3>
          <div className="row">
            <button className="btn ghost" onClick={()=>navigator.clipboard.writeText(shopping.map(i=>`• ${i.name} – ${i.qty} ${i.unit}`).join('\n')||'')}>Copy</button>
            <button className="btn ghost" onClick={()=>setShopping([])}>Clear</button>
          </div>
        </div>
        <div className="grid" style={{marginTop:8}}>
          {shopping.length===0 && <div className="small muted">No items yet.</div>}
          {shopping.map(i=> (
            <div key={i.name} className="item">
              <div><b>{i.name}</b><div className="small muted">{i.qty} {i.unit}</div></div>
              <button className="btn ghost" onClick={()=>setShopping(prev=>prev.filter(x=>x.name!==i.name))}>✕</button>
            </div>
          ))}
        </div>
      </section>

      <section className="card" style={{marginTop:12}}>
        <div className="row" style={{alignItems:'center',justifyContent:'space-between'}}>
          <h3 style={{margin:0}}>History</h3>
        </div>
        <div className="grid" style={{marginTop:8}}>
          {history.length===0 && <div className="small muted">No history yet.</div>}
          {history.map((h,idx)=> (
            <div key={idx} className="item"><div><b>{h.name}</b><div className="small muted">{new Date(h.dateISO).toLocaleString()} • {h.servings} servings</div></div></div>
          ))}
        </div>
      </section>

      <footer className="small muted" style={{marginTop:12}}>Pro tip: uncheck items when you run out—no need to retype. Data stays on your device.</footer>
    </div>
  )
}

function RecipeModal({recipe, servings, onClose, onAddMissing, onCook, pantry, custom, saveCustom, deduct, setDeduct}){
  const [edit,setEdit]=useState(false)
  const [draft,setDraft]=useState(custom?.ingredients||recipe.ingredients)
  useEffect(()=>setDraft(custom?.ingredients||recipe.ingredients),[recipe.id])
  const scaled=useMemo(()=>scale(draft,recipe.baseServings,servings),[draft,recipe.baseServings,servings])
  const map=new Map(pantry.filter(p=>p.inStock).map(p=>[p.name.toLowerCase(),p]))
  return (
    <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',backdropFilter:'blur(2px)',display:'grid',placeItems:'center',padding:16,zIndex:20}} onClick={onClose}>
      <div className="card" style={{maxWidth:600,width:'100%'}} onClick={e=>e.stopPropagation()}>
        <div className="row" style={{alignItems:'center',justifyContent:'space-between'}}>
          <h3 style={{margin:0}}>{recipe.name} – {servings} servings</h3>
          <button className="btn ghost" onClick={onClose}>✕</button>
        </div>
        <div className="row" style={{justifyContent:'flex-end',marginTop:8}}>
          <button className="btn ghost" onClick={()=>setEdit(x=>!x)}>{edit?'Done':'Customize'}</button>
        </div>
        {!edit && (
          <div className="grid" style={{marginTop:8}}>
            {scaled.map((i,idx)=>{
              const have=map.get(i.name.toLowerCase()); const ok=have && have.unit===i.unit && have.qty>=i.qty
              return (
                <div key={idx} className="item"><div><b>{i.name}</b><div className="small muted">{i.qty} {i.unit}</div></div><span className="badge" style={{background:ok?'#065f46':'#3f3f46',borderColor:ok?'#16a34a':'#71717a'}}>{ok?'Have':'Need'}</span></div>
              )
            })}
          </div>
        )}
        {edit and (
          <div className="grid" style={{marginTop:8}}>
            {draft.map((i,idx)=> (
              <div key={idx} className="row" style={{alignItems:'center'}}>
                <input placeholder="Ingredient" value={i.name} onChange={e=>setDraft(d=>d.map((x,j)=>j===idx?{...x,name:e.target.value}:x))} style={{flex:1}}/>
                <input placeholder="Qty" value={i.qty} onChange={e=>setDraft(d=>d.map((x,j)=>j===idx?{...x,qty:Number(e.target.value)||0}:x))} style={{width:80}}/>
                <input placeholder="Unit" value={i.unit} onChange={e=>setDraft(d=>d.map((x,j)=>j===idx?{...x,unit:e.target.value}:x))} style={{width:90}}/>
                <button className="btn ghost" onClick={()=>setDraft(d=>d.filter((_,j)=>j!==idx))}>✕</button>
              </div>
            ))}
            <button className="btn ghost" onClick={()=>setDraft(d=>[...d,{name:'',qty:0,unit:''}])}>Add line</button>
            <div className="row" style={{justifyContent:'flex-end'}}>
              <button className="btn ghost" onClick={()=>saveCustom(draft.filter(i=>i.name.trim()))}>Save Custom</button>
            </div>
          </div>
        )}
        <div className="row" style={{justifyContent:'space-between',marginTop:8}}>
          <button className="btn ghost" onClick={onAddMissing}>Add missing</button>
          <div className="right">
            <label className="small" style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" checked={deduct} onChange={e=>setDeduct(e.target.checked)}/> Deduct from pantry</label>
            <button className="btn" onClick={()=>onCook(deduct)}>Cooked this</button>
          </div>
        </div>
      </div>
    </div>
  )
}

function merge(prev,items){
  const map=new Map(prev.map(i=>[i.name.toLowerCase()+'|'+i.unit,{...i}]))
  for(const it of items){
    const k=it.name.toLowerCase()+'|'+it.unit
    if(map.has(k)) map.get(k).qty=+(map.get(k).qty+it.qty).toFixed(2)
    else map.set(k,{...it})
  }
  return Array.from(map.values())
}

function cap(s){return s.replace(/(^|\s)\w/g,c=>c.toUpperCase())}
