// --- reemplaza todo el bloque de imports al inicio de src/App.jsx con esto ---
import React, { useEffect, useMemo, useState, createContext, useContext, useRef } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  NavLink,
  useNavigate,
  useParams,
  useLocation
} from "react-router-dom";



import {
  Map as MapIcon,    // lo usas como <MapIcon/>
  MapPin,
  Shield,
  Phone,
  Mail,
  LogIn,
  LogOut,
  BookOpen,
  Car,
  QrCode,
  Search,
  HelpCircle
} from "lucide-react";
import { motion } from "framer-motion";
import QRCode from "react-qr-code";

import logo from "./assets/logo.png";
import banner from "./assets/banner.png";
import heroPerson from "./assets/hero-person.png";
import avatarsImg from "./assets/avatars.png"; // si tienes un sprite o imagen compuesta
import marcadores from "./assets/marcadores.png";

/* Avatares individuales */
import avatar1 from "./assets/avatar1.png";
import avatar2 from "./assets/avatar2.png";
import avatar3 from "./assets/avatar3.png";

/* Imagen por defecto por si falla la clave */
import avatarDefault from "./assets/usuarios2.png";


/* Leaflet: importar componentes y CSS (necesario para que MapContainer funcione y se vean los iconos) */
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import 'leaflet/dist/leaflet.css'; // obligatorio

// arreglar rutas de iconos cuando usas Vite / ES modules
import L from 'leaflet';
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: new URL('leaflet/dist/images/marker-icon-2x.png', import.meta.url).href,
  iconUrl:       new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href,
  shadowUrl:     new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href,
});

/* NOTA: no añadas más `import React ...` en otras partes del archivo.
   Si necesitas algún hook extra (por ejemplo useRef), ya está incluido arriba. */
// ---------------------------------------------------------------------------

// ====== util (UNICA definición) ======
async function hashPasswordSHA256(password){
  try{
    if(typeof window !== 'undefined' && window.crypto && crypto.subtle && typeof crypto.subtle.digest === 'function'){
      const enc = new TextEncoder();
      const data = enc.encode(password);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2,'0')).join('');
    }
  }catch(e){
    console.warn("crypto.subtle no disponible, usando fallback (demo).", e);
  }
  // fallback (no seguro) -> base64 (solo para demo)
  try{
    return btoa(unescape(encodeURIComponent(password)));
  }catch(e){
    return password; // última alternativa (muy inseguro) - solo demo
  }
}
// =====================================

/* ============================
   Avatar helpers & component
   ============================ */
const AVATARS = { avatar1, avatar2, avatar3 };
const avatarUrl = (key) => AVATARS[key] || AVATARS['avatar1'];
const randomAvatarKey = () => `avatar${Math.floor(Math.random() * 3) + 1}`; // avatar1..avatar3

function Avatar({ srcKey = 'avatar1', alt = 'Avatar', size = 48, className = '' }) {
  const src = avatarUrl(srcKey);
  // choose size class to keep visual consistency
  const sizeClass = size <= 32 ? 'avatar--sm' : (size <= 48 ? 'avatar--md' : 'avatar--lg');
  const style = { width: size, height: size };
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      className={`avatar ${sizeClass} ${className}`}
      style={style}
      onError={(e) => { e.currentTarget.src = AVATARS['avatar1']; }}
    />
  );
}

/************************************
 * 🔐 Auth simulada (centralizado)
 ************************************/
const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("ep_user"));
    } catch {
      return null;
    }
  });

  const login = (payload) => {
    // normaliza payload: si ya viene un usuario completo, respétalo
    const u = payload.id ? { ...payload } : {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `u_${Date.now()}`,
      avatar: randomAvatarKey(),
      ...payload
    };

    setUser(u);
    localStorage.setItem("ep_user", JSON.stringify(u));

    // añadir al listado global de usuarios demo (si no existe)
    const users = api.getUsers();
    if(!users.find(x => x.email === u.email)) {
      users.push(u);
      api.setUsers(users);
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("ep_user");
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

/************************************
 * 💾 Mock API (localStorage)
 ************************************/
const seedParkings = () => [
  {id:"p1", name:"Cochera Centro – Mercaderes", district:"Cercado", lat:-16.399, lng:-71.536, price:5, capacity:30, available:18, ownerId:"o1", promo:"-20% por 2h", nextAvailable:"hoy 14:30"},
  {id:"p2", name:"Cochera Yanahuara Plaza", district:"Yanahuara", lat:-16.392, lng:-71.548, price:6, capacity:20, available:0, ownerId:"o2", promo:null, nextAvailable:"hoy 13:10"},
  {id:"p3", name:"Cochera Cayma Mall", district:"Cayma", lat:-16.363, lng:-71.548, price:7, capacity:50, available:22, ownerId:"o2", promo:"3x2", nextAvailable:"—"},
  {id:"p4", name:"Cochera JLByR – Salaverry", district:"JLByR", lat:-16.422, lng:-71.512, price:4, capacity:18, available:4, ownerId:"o3", promo:null, nextAvailable:"—"},
  {id:"p5", name:"Cochera Paucarpata – Av. Principal", district:"Paucarpata", lat:-16.438, lng:-71.510, price:3.5, capacity:15, available:0, ownerId:"o4", promo:"S/2 menos en noche", nextAvailable:"hoy 15:00"},
  {id:"p6", name:"Cochera Cerro Colorado – Aeropuerto", district:"Cerro Colorado", lat:-16.341, lng:-71.583, price:8, capacity:60, available:43, ownerId:"o5", promo:"-10% con QR", nextAvailable:"—"},
];

const api = {
  init(){
    if(!localStorage.getItem("ep_seeded")){
      localStorage.setItem("ep_parkings", JSON.stringify(seedParkings()));
      localStorage.setItem("ep_users", JSON.stringify([
        {id:"admin1", name:"Admin", email:"admin@ep.pe", role:"admin", avatar:"avatar1"},
        {id:"o1", name:"Rosa Dueña", email:"rosa@ep.pe", role:"owner", avatar:"avatar2"},
        {id:"o2", name:"Luis Dueño", email:"luis@ep.pe", role:"owner", avatar:"avatar3"},
        {id:"c1", name:"Carlos Cliente", email:"carlos@ep.pe", role:"client", avatar:"avatar1"}
      ]));
      localStorage.setItem("ep_reservations", JSON.stringify([]));
      localStorage.setItem("ep_seeded", "1");
    }
  },
  getParkings(){ return JSON.parse(localStorage.getItem("ep_parkings")||"[]") },
  setParkings(next){ localStorage.setItem("ep_parkings", JSON.stringify(next)) },
  getUsers(){ return JSON.parse(localStorage.getItem("ep_users")||"[]") },
  setUsers(next){ localStorage.setItem("ep_users", JSON.stringify(next)) },
  getReservations(){ return JSON.parse(localStorage.getItem("ep_reservations")||"[]") },
  setReservations(next){ localStorage.setItem("ep_reservations", JSON.stringify(next)) },
};

/************************************
 * 🧭 Navbar, Footer y Layout
 ************************************/
function Navbar(){
  const {user, logout} = useAuth();
  const navigate = useNavigate();
  const links = [
    {to:"/", label:"Inicio"},
    {to:"/mapa", label:"Mapa"},
    {to:"/manual", label:"Manual"},
    {to:"/contacto", label:"Contacto"},
    {to:"/roadmap", label:"Roadmap"},
  ];

  return (
    <header className="sticky top-0 z-30 backdrop-blur" style={{background:'linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01))', borderBottom:'1px solid rgba(255,255,255,.04)'}}>
      <div className="maxw flex items-center justify-between py-3 px-4">
        <NavLink to="/" className="flex items-center gap-3">
          <img src={logo} alt="EstacionaPe" className="logo logo--small" />
          <h1 className="brand-title">EstacionaPe</h1>
        </NavLink>

        <nav className="hidden md:flex items-center gap-6">
          {links.map(l => (
            <NavLink key={l.to} to={l.to} className={({isActive})=>`text-sm ${isActive?"text-white":"text-white/70 hover:text-white"}`}>{l.label}</NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden md:block" style={{height:44}}>
            <img src={banner} alt="Banner" className="banner" style={{height:44, objectFit:'contain'}} />
          </div>
          {user ? (
            <>
              <NavLink to={user.role === 'admin' ? '/admin' : '/dashboard'} className="flex items-center gap-2">
                <Avatar srcKey={user.avatar || 'avatar1'} size={36} className="avatar-border" />
                <span className="text-sm ml-1">{user.name || user.email}</span>
              </NavLink>
              <button className="btn btn-outline text-sm" onClick={()=>{logout(); navigate('/')}}><LogOut className="w-4 h-4"/>Salir</button>
            </>
          ) : (
            <>
              <NavLink to="/login" className="btn btn-outline text-sm"><LogIn className="w-4 h-4"/> Ingresar</NavLink>
              <NavLink to="/registro" className="btn text-sm">Crear cuenta</NavLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

function Footer(){
  return (
    <footer className="mt-20" style={{borderTop:'1px solid rgba(255,255,255,.1)'}}>
      
        
      
      <div className="text-center text-white/40 text-xs py-4">© {new Date().getFullYear()} EstacionaPe.</div>
    </footer>
  );
}

function Layout({children}){
  return (
    <div>
      <Navbar/>
      <main className="maxw px-4">{children}</main>

      {/* botón flotante visible en todas las pantallas */}
      <ContactFab />

      <Footer/>
    </div>
  )
}


/************************************
 * 🏠 Inicio / Landing
 ************************************/
function Home(){
  const navigate = useNavigate();
  return (
    <section className="mt-8">
      <div className="grid lg:grid-cols-2 gap-8 items-center">
        <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} transition={{duration:.6}} className="space-y-6">
          <h1 className="text-4xl md:text-5xl font-extrabold leading-tight">
            Encuentra cocheras disponibles en <span className="text-[color:var(--brand-400)]">Arequipa</span>
          </h1>
          <p className="text-white/80 text-lg">Busca, reserva y paga con QR en segundos. Dueños pueden registrar y actualizar la disponibilidad en tiempo real. Todo en una interfaz clara y moderna.</p>
          <div className="flex flex-wrap gap-3">
            <button className="btn" onClick={()=>navigate('/mapa')}><MapIcon className="w-4"/> Ver mapa</button>
            <button className="btn btn-outline" onClick={()=>navigate('/manual')}><BookOpen className="w-4"/> Manual de uso</button>
          </div>
          <div className="flex items-center gap-3">
            <span className="chip ok">Disponible</span>
            <span className="chip bad">No disponible</span>
            <span className="chip warn">Próxima disponibilidad</span>
          </div>
        </motion.div>

        <motion.div initial={{opacity:0, y:20}} animate={{opacity:1, y:0}} transition={{duration:.6, delay:.1}}>
          <div className="card relative overflow-hidden flex items-center justify-center" style={{minHeight:240}}>
            <img src={heroPerson} alt="Explaining app" className="hero-illustration" />
          </div>
        </motion.div>
      </div>
      <div className="mt-10 grid md:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-start gap-4">
            <div style={{flex:'0 0 68px'}}>
              <div className="card" style={{borderRadius:12, padding:'0.6rem', display:'flex', alignItems:'center', justifyContent:'center'}}>
                <MapPin className="w-6 h-6" />
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-lg">¿Por qué se creó EstacionaPe?</h3>
              <p className="text-sm mt-2 text-white/70">
                Para reducir el tiempo que pasas buscando estacionamiento, disminuir la congestión en zonas
                céntricas y ofrecer una experiencia digital segura. Facilitamos la reserva, el pago y la gestión
                de cocheras, beneficiando tanto a conductores como a propietarios.
              </p>
              <div className="mt-3 text-sm text-white/70">
                <strong>Objetivos:</strong>
                <ul className="mt-2 text-white/70" style={{marginLeft:'1rem'}}>
                  <li>Hacer más eficiente la ocupación de espacios de parqueo.</li>
                  <li>Reducir emisiones por menos vueltas buscando lugar.</li>
                  <li>Generar nuevos canales de ingresos para dueños de cocheras.</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex items-start gap-4">
            <div style={{flex:'0 0 68px'}}>
              <div className="card" style={{borderRadius:12, padding:'0.6rem', display:'flex', alignItems:'center', justifyContent:'center'}}>
                <Shield className="w-6 h-6" />
              </div>
            </div>
            <div>
              <h3 className="font-semibold text-lg">¿A quién beneficia?</h3>
              <p className="text-sm mt-2 text-white/70">
                Pensamos en tres perfiles: conductores que quieren ahorrar tiempo, propietarios de cocheras que 
                desean llenar espacios y administradores que buscan datos y control. La app está diseñada para escalar.
              </p>
              <div className="mt-3">
                <div className="text-sm text-white/70"><strong>Funciones clave:</strong></div>
                <ul className="mt-2 text-white/70" style={{marginLeft:'1rem'}}>
                  <li>Mapa interactivo con pins (disponible / no disponible).</li>
                  <li>Reserva rápida con pago QR.</li>
                  <li>Panel para dueños: crear y actualizar espacios.</li>
                  <li>Historial y recomendaciones futuras (próximas sprints).</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-12 card flex items-center justify-between gap-4">
        <div className="text-lg md:text-xl font-semibold">EstacionaPe – <span className="text-[color:var(--brand-300)]">"tu sitio seguro, altoque"</span></div>
      </div>
    </section>
  );
}

/************************************
 * 🗺️ Mapa
 ************************************/
const arequipaCenter = { lat:-16.3989, lng:-71.5350 };

function useParkings(){
  const [parkings, setParkings] = useState(api.getParkings());
  useEffect(()=>{
    const id = setInterval(()=>{
      const next = api.getParkings().map(p=>{
        if(Math.random()<0.25){
          const delta = Math.random()<0.5? -1: 1;
          const avail = Math.max(0, Math.min(p.capacity, p.available + delta));
          return {...p, available: avail};
        }
        return p;
      });
      api.setParkings(next);
      setParkings(next);
    }, 15000);
    return ()=>clearInterval(id);
  },[]);
  return [parkings, setParkings];
}

function markerIcon(kind){
  // Usamos L.divIcon con CSS (.marker .ok/.bad/.warn) ya definidas en index.css
  return L.divIcon({className:`marker ${kind}`, iconSize:[20,20], html: `<span class="marker ${kind}"></span>`});
}

function Mapa(){
  const {user} = useAuth();
  const [parkings] = useParkings();
  const [query, setQuery] = useState("");
  const [onlyAvail, setOnlyAvail] = useState(false);
  const navigate = useNavigate();

  const filtered = useMemo(()=> parkings.filter(p=>{
    const ok = p.name.toLowerCase().includes(query.toLowerCase()) || p.district.toLowerCase().includes(query.toLowerCase());
    const avail = !onlyAvail || p.available>0;
    return ok && avail;
  }), [parkings, query, onlyAvail]);

  const handleReserve = (parking) => {
    if(!user){
      alert("Debes iniciar sesión como cliente para reservar.");
      navigate('/login');
      return;
    }
    if(user.role!=="client"){ alert("Este flujo es para clientes."); return; }
    const res = { id: crypto.randomUUID(), parkingId: parking.id, userId: user.id, status:"pendiente", createdAt: Date.now(), amount: parking.price };
    const all = api.getReservations();
    all.push(res); api.setReservations(all);
    alert("Reserva creada. Continúa al pago por QR.");
    navigate(`/pago/${res.id}`);
  };

  return (
    <section className="mt-8" style={{display:'grid', gridTemplateColumns:'1fr 380px', gap:'1.5rem'}}>
      <div className="card" style={{overflow:'hidden'}}>
        <div style={{height:'64vh'}}>
          <MapContainer center={arequipaCenter} zoom={13} scrollWheelZoom className="h-full w-full" style={{borderRadius:'1rem', overflow:'hidden'}}>
            <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            {filtered.map(p=>{
              const kind = p.available>0 ? 'ok' : (p.nextAvailable && p.nextAvailable!=='—' ? 'warn':'bad');
              return (
                <Marker key={p.id} position={[p.lat, p.lng]} icon={markerIcon(kind)}>
                  <Popup>
                    <div className="text-sm">
                      <div className="font-semibold">{p.name}</div>
                      <div className="text-white/70">Distrito: {p.district}</div>
                      <div className="mt-1" style={{display:'flex', alignItems:'center', gap:'.5rem'}}>
                        <span className={`chip ${kind}`}>{p.available>0? `${p.available} libres` : (p.nextAvailable && p.nextAvailable!=='—'? `Próx: ${p.nextAvailable}`:"Completo")}</span>
                        {p.promo && <span className="chip warn">Promo: {p.promo}</span>}
                      </div>
                      <div className="mt-1">Tarifa: <span className="font-semibold">S/{p.price} x hora</span></div>
                      <div className="mt-2" style={{display:'flex', gap:'.5rem'}}>
                        <a className="btn btn-outline text-xs" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}><MapPin className="w-3"/> Cómo llegar</a>
                        <button className="btn text-xs" disabled={p.available===0} onClick={()=>handleReserve(p)}><Car className="w-3"/> Reservar</button>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              )
            })}
          </MapContainer>
        </div>
      </div>

      <aside className="space-y-4">
        <div className="card">
          <div className="flex items-center gap-2 text-sm"><Search className="w-4"/> Buscar</div>
          <input className="input mt-2" placeholder="Nombre o distrito (Cercado, Yanahuara, Cayma, …)" value={query} onChange={e=>setQuery(e.target.value)}/>
          <div className="mt-3 flex items-center gap-2">
            <input id="only" type="checkbox" className="w-4 h-4" checked={onlyAvail} onChange={e=>setOnlyAvail(e.target.checked)}/>
            <label htmlFor="only" className="text-sm text-white/80">Solo disponibles</label>
          </div>
        </div>

        <div className="card">
          <div className="font-semibold mb-2">Resultados ({filtered.length})</div>
          <div className="max-h-[44vh] overflow-auto" style={{borderTop:'1px solid rgba(255,255,255,.06)'}}>
            {filtered.map(p=>{
              const kind = p.available>0 ? 'ok' : (p.nextAvailable && p.nextAvailable!=='—' ? 'warn':'bad');
              return (
                <div key={p.id} className="py-3" style={{borderBottom:'1px solid rgba(255,255,255,.06)'}}>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm">{p.name}</div>
                      <div className="text-xs text-white/60">{p.district} · S/{p.price}/h</div>
                    </div>
                    <span className={`chip ${kind}`}>{p.available>0? `${p.available} libres`:(p.nextAvailable && p.nextAvailable!=='—'? `Próx: ${p.nextAvailable}`:"Completo")}</span>
                  </div>
                  <div className="mt-2 flex gap-2">
                    <a className="btn btn-outline text-xs" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}>Ir</a>
                    <button className="btn text-xs" disabled={p.available===0} onClick={()=>handleReserve(p)}>Reservar</button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </aside>
    </section>
  );
}

/************************************
 * 💳 Pago por QR (simulado)
 ************************************/
function PagoQR(){
  // hooks de react-router (asegúrate de importarlos arriba del fichero)
  const { id } = useParams();            // recoge el :id de la ruta /pago/:id
  const location = useLocation();        // recoge location.state si enviaste algo al navegar
  const navigate = useNavigate();

  // ejemplo: obtener info del parking desde tu 'api' mock (ajusta según tu api)
  // Si no tienes api.getParkingById, intenta con api.getParkings()
  let parking = null;
  try{
    if (typeof api?.getParkingById === 'function'){
      parking = api.getParkingById(id);
    } else if (typeof api?.getParkings === 'function'){
      parking = api.getParkings().find(p => String(p.id) === String(id));
    }
  }catch(e){
    console.warn("PagoQR: fallo al obtener parking desde api", e);
  }

  // value que codificaremos en el QR. Si al navegar pusiste location.state.paymentUrl lo usamos,
  // si no, construimos un valor por defecto.
  const paymentUrl = location?.state?.paymentUrl || `estacionape://pay?parkingId=${id}`;

  // datos a mostrar
  const title = parking?.name || `Reserva #${id || '—'}`;
  const price = parking?.price || parking?.tarifa || "S/ 3.00 / h";

  // manejo simple de navegación: volver a mapa o dashboard
  const onClose = () => navigate(-1);

  return (
    <section className="mt-8 max-w-md mx-auto card text-center">
      <h2 className="text-xl font-semibold mb-3">{title}</h2>

      <div className="text-sm text-white/70 mb-4">
        {parking ? (
          <>Pago para: <strong className="text-white/90">{parking.name}</strong> — <span className="chip ok">{price}</span></>
        ) : (
          <>ID del pago: <strong className="text-white/90">{id}</strong></>
        )}
      </div>

      <div className="mb-6">
        {/* react-qr-code: muestra el QR; ajusta size si quieres */}
        <div style={{display:'inline-block', padding:12, background:'linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01))', borderRadius:12}}>
          <QRCode value={String(paymentUrl)} size={160} />
        </div>
      </div>

      <div className="flex gap-2 justify-center">
        <a className="btn" href={paymentUrl}>Pagar (abrir)</a>
        <button className="btn btn-outline" onClick={onClose}>Volver</button>
      </div>

      <div className="text-xs text-white/60 mt-3">Escanea el QR con la app o cámara para pagar. (Demo)</div>
    </section>
  );
}

/************************************
 * 👤 Login (con validación de contraseña)
 ************************************/
function Login(){
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if(!email || !password){
      alert("Por favor ingresa email y contraseña.");
      return;
    }

    setSubmitting(true);
    try{
      const users = Array.isArray(api.getUsers?.()) ? api.getUsers() : [];
      const user = users.find(u => u.email && u.email.toLowerCase() === email.toLowerCase());

      if(!user){
        const goReg = confirm("No existe cuenta con ese correo. ¿Deseas registrarte?");
        if(goReg) navigate('/registro');
        return;
      }

      if(user.passwordHash){
        const inputHash = await hashPasswordSHA256(password);
        if(inputHash !== user.passwordHash){
          alert("Contraseña incorrecta. Revisa e intenta de nuevo.");
          return;
        }
        const safeUser = { ...user }; delete safeUser.passwordHash;
        login(safeUser);
        alert(`¡Bienvenido/a ${safeUser.name || ''}!`);
        navigate(safeUser.role === 'admin' ? '/admin' : (safeUser.role === 'owner' ? '/dashboard' : '/mapa'));
        return;
      }

      const confirmLogin = confirm("Cuenta sin contraseña (registro antiguo). ¿Deseas iniciar sesión?");
      if(confirmLogin){
        const safeUser = { ...user }; delete safeUser.passwordHash;
        login(safeUser);
        alert(`Sesión iniciada (cuenta antigua). Te recomendamos registrarte de nuevo con contraseña.`);
        navigate(safeUser.role === 'admin' ? '/admin' : (safeUser.role === 'owner' ? '/dashboard' : '/mapa'));
        return;
      }
    }catch(err){
      console.error("Error durante login:", err);
      alert("Ocurrió un error. Intenta de nuevo.");
    }finally{
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-10 max-w-xl mx-auto card">
      <div className="text-xl font-semibold mb-4">Ingresar</div>

      <form onSubmit={submit} className="grid gap-4">
        <div className="field">
          <label className="text-sm text-white/80">Email</label>
          <input
            type="email"
            className="input"
            value={email}
            onChange={e=>setEmail(e.target.value)}
            placeholder="tucorreo@correo.com"
            required
          />
        </div>

        <div className="field">
          <label className="text-sm text-white/80">Contraseña</label>
          <input
            type="password"
            className="input"
            value={password}
            onChange={e=>setPassword(e.target.value)}
            placeholder="Tu contraseña"
            required
          />
        </div>

        <div className="flex gap-2 items-center">
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Ingresando..." : <><LogIn className="w-4 mr-2" /> Entrar</>}
          </button>

          <NavLink to="/registro" className="btn btn-outline">Crear cuenta</NavLink>
        </div>
      </form>

      <div className="text-sm text-white/60 mt-3">
        Para demo: las contraseñas se hashean en el navegador (SHA-256). En producción debes mover la autenticación al backend y usar hashing seguro (bcrypt/argon2) + TLS.
      </div>
    </section>
  );
}


/************************************
 * 🗂️ Dashboards por rol
 ************************************/
function Dashboard(){
  const {user} = useAuth();
  if(!user) return <div className="mt-10">Inicia sesión para ver tu panel.</div>
  if(user.role==='admin') return <AdminPanel/>;
  if(user.role==='owner') return <OwnerPanel/>;
  return <ClientPanel/>;
}

function AdminPanel(){
  const [users, setUsers] = useState(api.getUsers());
  const [parkings] = useState(api.getParkings());
  useEffect(()=>{ api.setUsers(users) },[users]);

  const addUser = () => {
    const name = prompt('Nombre del usuario'); if(!name) return;
    const email = prompt('Correo'); if(!email) return;
    const role = prompt('Rol: admin/owner/client')||'client';
    const newUser = { id: crypto.randomUUID(), name, email, role, avatar: randomAvatarKey() };
    setUsers([...users, newUser]);
  }
  const removeUser = (id) => setUsers(users.filter(u=>u.id!==id));

  return (
    <section className="mt-8 grid lg:grid-cols-2 gap-6">
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold">Usuarios</div>
          <button className="btn btn-outline" onClick={addUser}>Agregar</button>
        </div>
        <table className="table">
          <thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th></th></tr></thead>
          <tbody>
            {users.map(u=> (
              <tr key={u.id}>
                <td style={{display:'flex', alignItems:'center', gap:'.6rem'}}>
                  <Avatar srcKey={u.avatar || 'avatar1'} alt={u.name} size={40} className="avatar-border" />
                  <div>
                    <div className="font-semibold">{u.name}</div>
                    <div className="text-xs text-white/60">{u.email}</div>
                  </div>
                </td>
                <td className="text-white/70">{u.email}</td><td><span className="chip warn">{u.role}</span></td>
                <td style={{textAlign:'right'}}><button className="text-red-300 hover:text-red-400" onClick={()=>removeUser(u.id)}>Eliminar</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card">
        <div className="font-semibold mb-3">Cocheras registradas ({parkings.length})</div>
        <table className="table">
          <thead><tr><th>Nombre</th><th>Distrito</th><th>Tarifa</th><th>Cap.</th><th>Libres</th></tr></thead>
        <tbody>
          {parkings.map(p=> (
            <tr key={p.id}>
              <td>{p.name}</td>
              <td className="text-white/70">{p.district}</td>
              <td>S/{p.price}</td>
              <td>{p.capacity}</td>
              <td><span className={`chip ${p.available>0?'ok':'bad'}`}>{p.available}</span></td>
            </tr>
          ))}
        </tbody>
        </table>
        <div className="text-xs text-white/50 mt-3">* Admin podrá editar/eliminar en futuras iteraciones.</div>
      </div>
    </section>
  );
}

function OwnerPanel(){
  const {user} = useAuth();
  const [parkings, setParkings] = useState(api.getParkings().filter(p=>p.ownerId===user.id || p.ownerId?.startsWith('o')));

  useEffect(()=>{
    const all = api.getParkings();
    const others = all.filter(a=>!parkings.find(p=>p.id===a.id));
    api.setParkings([...parkings, ...others]);
  },[parkings]);

  const addParking = () => {
    const name = prompt('Nombre de la cochera'); if(!name) return;
    const district = prompt('Distrito (Cercado, Yanahuara, Cayma, JLByR, Paucarpata, Cerro Colorado)')||'Cercado';
    const lat = parseFloat(prompt('Latitud (ej. -16.40)')||arequipaCenter.lat);
    const lng = parseFloat(prompt('Longitud (ej. -71.53)')||arequipaCenter.lng);
    const price = parseFloat(prompt('Tarifa S/ por hora')||5);
    const capacity = parseInt(prompt('Capacidad')||20,10);
    const np = {id:crypto.randomUUID(), name, district, lat, lng, price, capacity, available:capacity, ownerId:user.id, promo:null, nextAvailable:'—'};
    setParkings([...parkings, np]);
  }

  const toggleAvail = (id, diff) => {
    setParkings(parkings.map(p=> p.id===id ? {...p, available: Math.max(0, Math.min(p.capacity, p.available + diff))}: p));
  }

  return (
    <section className="mt-8 grid lg:grid-cols-2 gap-6">
      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <div className="font-semibold">Mis cocheras</div>
          <button className="btn btn-outline" onClick={addParking}>Registrar</button>
        </div>
        {parkings.length===0 && <div className="text-white/70 text-sm">Aún no registras cocheras.</div>}
        <div className="space-y-3">
          {parkings.map(p=> (
            <div key={p.id} className="bg-white/5 rounded-2xl p-4" style={{border:'1px solid rgba(255,255,255,.1)'}}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold">{p.name}</div>
                  <div className="text-sm text-white/60">{p.district} · S/{p.price}/h · Cap: {p.capacity}</div>
                </div>
                <span className={`chip ${p.available>0?'ok':'bad'}`}>{p.available} libres</span>
              </div>
              <div className="mt-3 flex gap-2">
                <button className="btn btn-outline text-xs" onClick={()=>toggleAvail(p.id, +1)}>+1 libre</button>
                <button className="btn btn-outline text-xs" onClick={()=>toggleAvail(p.id, -1)}>-1 libre</button>
                <a className="btn text-xs" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}><MapPin className="w-3"/> Ver ubicación</a>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="font-semibold mb-2">Consejos</div>
        <ul className="list-disc list-inside text-white/70 text-sm space-y-1">
          <li>Actualiza la <strong>disponibilidad</strong> con frecuencia.</li>
          <li>Activa <strong>promociones</strong> en horas valle.</li>
          <li>Añade <strong>fotos</strong> y detalles (Sprint 2).</li>
        </ul>
      </div>
    </section>
  );
}

function ClientPanel(){
  const {user} = useAuth();
  const [reservations, setReservations] = useState(api.getReservations().filter(r=>r.userId===user.id));
  const parkings = useMemo(()=> api.getParkings(), []);
  useEffect(()=>{
    const all = api.getReservations();
    const mine = all.filter(r=>r.userId===user.id);
    setReservations(mine);
  },[user]);

  const parkingById = (id)=> parkings.find(p=>p.id===id);

  return (
    <section className="mt-8 grid lg:grid-cols-2 gap-6">
      <div className="card">
        <div className="font-semibold mb-2">Mis reservas</div>
        {reservations.length===0 && <div className="text-sm text-white/70">Aún no tienes reservas. Ve al <NavLink className="underline" to="/mapa">Mapa</NavLink>.</div>}
        <div className="space-y-3">
          {reservations.map(r=> (
            <div key={r.id} className="bg-white/5 rounded-2xl p-4" style={{border:'1px solid rgba(255,255,255,.1)'}}>
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-semibold">{parkingById(r.parkingId)?.name}</div>
                  <div className="text-sm text-white/60">S/{r.amount} · {new Date(r.createdAt).toLocaleString()}</div>
                </div>
                <span className={`chip ${r.status==='pagado'?'ok':'warn'}`}>{r.status}</span>
              </div>
              {r.status!=='pagado' && <NavLink to={`/pago/${r.id}`} className="btn btn-outline text-xs mt-3">Pagar ahora</NavLink>}
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="font-semibold mb-2">Recomendaciones</div>
        <div className="text-sm text-white/70">Basadas en tu actividad (mock). <NavLink className="underline" to="/mapa">Explora el mapa</NavLink>.</div>
      </div>
    </section>
  );
}

/************************************
 * 📘 Manual & ☎️ Contacto & 🗺 Roadmap
 ************************************/
function Manual(){
  return (
    <section className="mt-10 space-y-6">
      <div className="card">
        <div className="flex items-center gap-2 text-lg font-semibold"><HelpCircle className="w-5"/> Manual de uso</div>
        <div className="mt-3 grid md:grid-cols-3 gap-6">
          <div>
            <div className="font-semibold">Para clientes</div>
            <ol className="list-decimal list-inside text-sm text-white/80 space-y-1 mt-2">
              <li>Ir a <strong>Mapa</strong>.</li>
              <li>Buscar por nombre o distrito y activar “Solo disponibles”.</li>
              <li>Click en un pin para ver detalles.</li>
              <li>Presiona <strong>Reservar</strong> y paga con <strong>QR</strong>.</li>
              <li>Revisa tus reservas en <strong>Mi Panel</strong>.</li>
            </ol>
          </div>
          <div>
            <div className="font-semibold">Para dueños</div>
            <ol className="list-decimal list-inside text-sm text-white/80 space-y-1 mt-2">
              <li>Ingresar como <strong>Dueño</strong>.</li>
              <li>Registrar tu cochera.</li>
              <li>Actualizar <strong>disponibilidad</strong> según entradas/salidas.</li>
              <li>Compartir enlace con tus clientes.</li>
            </ol>
          </div>
          <div>
            <div className="font-semibold">Para administradores</div>
            <ol className="list-decimal list-inside text-sm text-white/80 space-y-1 mt-2">
              <li>Gestionar usuarios.</li>
              <li>Monitorear cocheras y estados.</li>
              <li>Definir reglas y bloqueos.</li>
            </ol>
          </div>
        </div>
        <div className="text-xs text-white/50 mt-4">* Se añadirá PDF y tutoriales en video.</div>
      </div>

      <div className="card">
        <div className="font-semibold mb-2">Contexto / Introducción</div>
        <p className="text-white/80 text-sm">EstacionaPe reduce el tiempo de búsqueda de estacionamiento en Arequipa y optimiza cocheras privadas. MVP prioriza UX y separación por roles para escalar sin reescribir la base.</p>
      </div>
    </section>
  );
}

/* =======================
   Página Contacto (componente)
   ======================= */
function Contacto(){
  return (
    <section className="mt-10 max-w-3xl mx-auto card">
      <h2 className="text-2xl font-semibold mb-3">Registra tu cochera, contactanos</h2>

      <div className="mt-6 text-sm text-white/60">
        <strong>Horario:</strong> Lun - Vie: 09:00 - 18:00. Responderemos a la brevedad.
      </div>
    </section>
  );
}

/* =======================
   ContactFab: botón flotante con tarjeta de contacto
   ======================= */
function ContactFab(){
  // uses React hooks that should already be available in this file
  const [open, setOpen] = useState(false);
  const ref = React.useRef(null);

  useEffect(()=>{
    function onDocClick(e){
      if(!open) return;
      if(ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('click', onDocClick);
    return ()=>document.removeEventListener('click', onDocClick);
  },[open]);

  const phone = "+51 956 222 110";
  const mail = "cris.luna.2001peru@gmail.com";

  return (
    <div ref={ref} className="contact-fab-wrapper" aria-live="polite">
      <button
        className="contact-fab-btn"
        aria-expanded={open}
        onClick={(e)=>{ e.stopPropagation(); setOpen(v=>!v); }}
        title="Contacto"
      >
        <img src={logo} alt="EstacionaPe" style={{width:36, height:36, objectFit:'contain'}}/>
      </button>

      {open && (
        <div role="dialog" aria-label="Información de contacto" className="contact-card" onClick={(e)=>e.stopPropagation()}>
          <div className="cc-header"><strong>Contacto</strong></div>

          <div className="cc-row">
            <svg className="cc-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.11-.21c1.2.48 2.5.74 3.85.74a1 1 0 011 1v3.5a1 1 0 01-1 1C10.29 22 2 13.71 2 3.5A1 1 0 013 2.5H6.5a1 1 0 011 1c0 1.35.26 2.65.74 3.85a1 1 0 01-.21 1.11l-2.2 2.23z"/></svg>
            <a className="cc-link" href={`tel:${phone.replace(/\s+/g,'')}`} onClick={()=>setOpen(false)}>{phone}</a>
          </div>

          <div className="cc-row">
            <svg className="cc-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden><path fill="currentColor" d="M20 4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V6a2 2 0 00-2-2zm0 4l-8 5L4 8V6l8 5 8-5v2z"/></svg>
            <a className="cc-link" href={`mailto:${mail}`} onClick={()=>setOpen(false)}>{mail}</a>
          </div>

          <div className="cc-actions">
            <a className="btn btn-outline cc-btn" href={`mailto:${mail}`} onClick={()=>setOpen(false)}>Enviar correo</a>
            <button className="btn cc-btn" onClick={()=>setOpen(false)}>Cerrar</button>
          </div>
        </div>
      )}
    </div>
  );
}


function Roadmap(){
  const stories = [
    {id:1, user:"admin", historia:"Quiero gestionar los usuarios (clientes y dueños de cochera) para mantener control.", prioridad:5, est:20, sprint:1, estado:"Pendiente"},
    {id:2, user:"cliente", historia:"Quiero ver las cocheras disponibles en un mapa interactivo para ubicar una cercana.", prioridad:5, est:20, sprint:1, estado:"Pendiente"},
    {id:3, user:"cochera", historia:"Quiero registrar y crear las cocheras que administro para que aparezcan en el sistema.", prioridad:5, est:15, sprint:1, estado:"Pendiente"},
    {id:4, user:"cochera", historia:"Quiero actualizar en tiempo real la disponibilidad de mis cocheras para informar al cliente.", prioridad:4, est:20, sprint:1, estado:"Pendiente"},
    {id:5, user:"cliente", historia:"Quiero ver si una cochera está disponible/no disponible para ahorrar tiempo.", prioridad:4, est:20, sprint:1, estado:"Pendiente"},
    {id:6, user:"cliente", historia:"Quiero registrarme e iniciar sesión para guardar mi historial de búsqueda.", prioridad:5, est:17, sprint:2, estado:"Pendiente"},
    {id:7, user:"cliente", historia:"Quiero reservar una cochera disponible para asegurar mi lugar.", prioridad:5, est:15, sprint:2, estado:"Pendiente"},
    {id:8, user:"cochera", historia:"Quiero publicar promociones y descuentos.", prioridad:3, est:14, sprint:2, estado:"Pendiente"},
    {id:9, user:"cliente", historia:"Quiero recibir recomendaciones de cocheras según mi historial para ahorrar tiempo.", prioridad:3, est:18, sprint:2, estado:"Pendiente"},
    {id:10, user:"cliente", historia:"Quiero saber en que momento estara disponible una cochera.", prioridad:3, est:16, sprint:2, estado:"Pendiente"},
    {id:11, user:"cliente", historia:"Quiero acceder a un manual que me guie a utilizar la app o web", prioridad:2, est:6, sprint:3, estado:"Pendiente"},
    {id:12, user:"cliente", historia:"Quiero tener un eslogan que me muestre una breve introduccion y contexto de EstacionaPe", prioridad:2, est:6, sprint:3, estado:"Pendiente"},
    {id:13, user:"cliente", historia:"Quiero acceder a una pantalla de contacto y ayuda al usuario", prioridad:2, est:6, sprint:3, estado:"Pendiente"},
    {id:14, user:"cliente", historia:"Quiero poder clic y que me guie en el mapa", prioridad:5, est:20, sprint:3, estado:"Pendiente"},
    {id:15, user:"cliente", historia:"Quiero realizar realizar el pago de mis reservas por QR", prioridad:5, est:15, sprint:3, estado:"Pendiente"},
  ];
  return (
    <section className="mt-10 card">
      <div className="font-semibold mb-4">Historias de usuario (Product Backlog)</div>
      <div style={{overflow:'auto'}}>
        <table className="table" style={{minWidth:760}}>
          <thead>
            <tr>
              <th>ID</th><th>Usuario</th><th>Historia</th><th>Prioridad</th><th>Estimación (h)</th><th>Sprint</th><th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {stories.map(s=> (
              <tr key={s.id}>
                <td>{s.id}</td>
                <td className="text-white/70">{s.user}</td>
                <td>{s.historia}</td>
                <td>{s.prioridad}</td>
                <td>{s.est}</td>
                <td>{s.sprint}</td>
                <td><span className="chip warn">{s.estado}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="text-xs text-white/50 mt-3">* Este backlog guía el desarrollo incremental. El MVP cubre parcialmente 1–5, 11–13, 14 y 15 (simulado).</div>
    </section>
  );
}

/************************************
 * 📝 Registro (con contraseña, hash SHA-256)
 ************************************/
function Registro(){
  const { login } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("client");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if(!email || !name){
      alert("Por favor completa nombre y correo.");
      return;
    }
    if(password.length < 6){
      alert("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if(password !== confirm){
      alert("Las contraseñas no coinciden.");
      return;
    }

    setSubmitting(true);
    try{
      const pwdHash = await hashPasswordSHA256(password);

      const newUser = {
        id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `u_${Date.now()}`,
        name,
        email,
        role,
        avatar: typeof randomAvatarKey === 'function' ? randomAvatarKey() : undefined,
        passwordHash: pwdHash,
        createdAt: new Date().toISOString()
      };

      const users = Array.isArray(api.getUsers?.()) ? api.getUsers() : [];
      const exists = users.find(u => u.email && u.email.toLowerCase() === newUser.email.toLowerCase());
      if(exists){
        alert("Ya existe una cuenta con ese correo. Por favor inicia sesión.");
        navigate('/login');
        return;
      }

      users.push(newUser);
      if(typeof api.setUsers === 'function') api.setUsers(users);

      // iniciar sesión con el usuario nuevo (guardamos la sesión en el mock auth)
      const safeUser = { ...newUser }; delete safeUser.passwordHash;
      login(safeUser);

      alert("Registro completado. Bienvenido/a!");
      navigate(newUser.role === 'admin' ? '/admin' : '/dashboard');
    }catch(err){
      console.error("Error en registro:", err);
      alert("Ocurrió un error al registrarte. Intenta de nuevo.");
    }finally{
      setSubmitting(false);
    }
  };

  return (
    <section className="mt-10 max-w-xl mx-auto card">
      <div className="text-xl font-semibold mb-4">Crear cuenta</div>
      <form onSubmit={submit} className="grid gap-4">
        <div className="field">
          <label className="text-sm text-white/80">Nombre</label>
          <input className="input" value={name} onChange={e=>setName(e.target.value)} placeholder="Tu nombre" />
        </div>

        <div className="field">
          <label className="text-sm text-white/80">Email</label>
          <input type="email" className="input" value={email} onChange={e=>setEmail(e.target.value)} placeholder="tucorreo@correo.com" />
        </div>

        <div className="field">
          <label className="text-sm text-white/80">Contraseña</label>
          <input type="password" className="input" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Min. 6 caracteres" />
        </div>

        <div className="field">
          <label className="text-sm text-white/80">Confirmar contraseña</label>
          <input type="password" className="input" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Repite la contraseña" />
        </div>

        <div className="field">
          <label className="text-sm text-white/80">Rol</label>
          <select className="input" value={role} onChange={e=>setRole(e.target.value)}>
            <option value="client">Cliente</option>
            <option value="owner">Dueño de cochera</option>
            <option value="admin">Administrador</option>
          </select>
        </div>

        <div className="flex gap-2 items-center">
          <button className="btn" type="submit" disabled={submitting}>
            {submitting ? "Creando..." : "Crear cuenta"}
          </button>
          <NavLink to="/login" className="btn btn-outline">Ya tengo cuenta</NavLink>
        </div>

        <div className="text-xs text-white/60 mt-2">
          Al registrarte aceptas que esta es una demo. En producción las contraseñas deben validarse y guardarse <strong>solo</strong> en el servidor.
        </div>
      </form>
    </section>
  );
}



/************************************
 * 🧱 App root
 ************************************/
function AppInner(){
  // Semilla de datos una vez
  useEffect(()=>{ api.init() },[]);

  return (
    <Router>
      <Layout>
        <Routes>
          <Route path="/" element={<Home/>}/>
          <Route path="/mapa" element={<Mapa/>}/>
          <Route path="/pago/:id" element={<PagoQR/>}/>
          <Route path="/login" element={<Login/>}/>
          <Route path="/registro" element={<Registro/>}/>
          <Route path="/dashboard" element={<Dashboard/>}/>
          <Route path="/admin" element={<AdminPanel/>}/>
          <Route path="/manual" element={<Manual/>}/>
          <Route path="/contacto" element={<Contacto/>}/>
          <Route path="/roadmap" element={<Roadmap/>}/>
        </Routes>
      </Layout>
    </Router>
  )
}

export default function App(){
  return (
    <AuthProvider>
      <AppInner/>
    </AuthProvider>
  )
}
