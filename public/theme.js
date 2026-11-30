(() => {
  const root = document.documentElement;
  // Keep the saved preference from the earlier sidebar-only setting.
  const key = 'tx-sidebar-style';
  const read = name => { try { return localStorage.getItem(name); } catch { return null; } };
  const save = (name,value) => { try { localStorage.setItem(name,value); } catch {} };
  const systemTheme = matchMedia('(prefers-color-scheme: dark)');
  const themeOptions = ['auto','light','dark'];
  let theme = read(key);
  if(!themeOptions.includes(theme))theme=null;
  const applyTheme = () => {
    const preference=theme??'dark';
    root.dataset.theme = preference==='auto' ? (systemTheme.matches?'dark':'light') : preference;
  };
  applyTheme();
  const fonts = ['Default','Geist','Inter','Manrope','Plus Jakarta Sans','DM Sans','IBM Plex Sans','Space Grotesk'];
  const options = {
    density:['relaxed','standard','tight'],
    radius:['4','8','12','16'],
    font:fonts,
    motion:['on','off'],
    focus:['standard','bold']
  };
  const appearance = {density:'standard',radius:'12',font:'Default',motion:'on',focus:'standard'};
  function applyPreference(name,value){
    appearance[name]=value;
    if(name==='font'){
      root.toggleAttribute('data-user-font',value!=='Default');
      root.style.setProperty('--tx-user-font',value==='Default'?'':`"${value}", system-ui, sans-serif`);
    }
    else root.dataset[name==='focus'?'focusRings':name]=value;
  }
  for(const name of Object.keys(appearance)){
    const saved=read('tx-appearance-'+name);
    applyPreference(name,options[name].includes(saved)?saved:appearance[name]);
  }
  window.trainerXAppearance = {
    theme:()=>theme??root.dataset.theme, fonts:()=>fonts,
    get:name=>appearance[name],
    set(name,value){
      if(!options[name]?.includes(value))return;
      applyPreference(name,value);
      save('tx-appearance-'+name,value);
    }
  };
  const colorKeys = {accent: 'tx-accent-color-v2', qr: 'tx-qr-color'};
  const defaults = {accent: '#545454', qr: '#000000'};
  const presets = [
    {id:'minimal-green', name:'Minimal Green', shades:['#051f20','#0b2b26','#163832','#235347','#8eb69b','#daf1de']},
    {id:'steel-blue', name:'Steel Blue', shades:['#06141b','#11212d','#253745','#4a5c6a','#9ba8ab','#ccd0cf']},
    {id:'warm-earth', name:'Warm Earth', shades:['#291c0e','#6e473b','#a78d78','#beb5a9','#e1d4c2']},
    {id:'gold', name:'Gold', shades:['#5a4a0d','#7a5e12','#a67917','#cc961f','#e8b84a','#f3d789','#fff3d8']},
    {id:'sky-blue', name:'Sky Blue', shades:['#04202e','#0a3c55','#0f5e83','#1786b4','#4fb3da','#98d5ee','#e1f2fa']},
    {id:'lime', name:'Lime', shades:['#1f2a05','#3d520b','#648215','#8fb61f','#b4d944','#d6ee8d','#f1fbd3']},
    {id:'neon-green', name:'Neon Green', shades:['#0f0f0f','#202020','#337418','#5dd62c','#f8f8f8']},
    {id:'purple-lime', name:'Purple & Lime', shades:['#3c1a47','#624070','#719500','#b6ff00','#d8f49f','#f2ebf5']}
  ];
  const presetKey = 'tx-accent-preset-v2';
  const colors = {...defaults};
  const validColor = value => /^#[0-9a-f]{6}$/i.test(value);
  let selectedPreset;
  function applyAccent() {
    const color = selectedPreset?.shades[3] ?? colors.accent;
    // The default gradient and its text color come from the effective appearance mode.
    if (!selectedPreset && color === defaults.accent) {
      root.style.removeProperty('--tx-selected-accent');
      root.style.removeProperty('--tx-selected-ink');
      return;
    }
    const [r,g,b] = color.slice(1).match(/../g).map(hex => {
      const value = parseInt(hex,16) / 255;
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    });
    const lightInk = .2126*r + .7152*g + .0722*b < .179;
    root.style.setProperty('--tx-selected-accent',color);
    root.style.setProperty('--tx-selected-ink',lightInk ? '#fff' : '#000');
  }
  function readColors() {
    for (const type of Object.keys(colors)) {
      const saved = read(colorKeys[type]);
      colors[type] = validColor(saved) ? saved.toLowerCase() : defaults[type];
    }
    selectedPreset = presets.find(preset => preset.id === read(presetKey));
    applyAccent();
  }
  readColors();
  window.trainerXColors = {
    defaultAccent: defaults.accent,
    get: type => type === 'accent' && selectedPreset ? selectedPreset.shades[3] : colors[type],
    presets: () => presets,
    selectedPreset: () => selectedPreset?.id,
    selectPreset(id) {
      const preset = presets.find(item => item.id === id);
      if (!preset) return;
      try { localStorage.setItem(presetKey,preset.id); } catch {}
      selectedPreset = preset;
      applyAccent();
    },
    set(type, value) {
      if (!Object.hasOwn(colors, type) || !validColor(value)) return;
      colors[type] = value.toLowerCase();
      try { localStorage.setItem(colorKeys[type], colors[type]); } catch {}
      if (type === 'accent') {
        try { localStorage.removeItem(presetKey); } catch {}
        selectedPreset = undefined;
        applyAccent();
      }
      if (type === 'qr') window.dispatchEvent(new Event('trainerx-qr-color'));
    },
    reset(type) { this.set(type, defaults[type]); }
  };
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const updateBrowserColor = () => {
    const dark = root.dataset.theme === 'dark';
    themeColor.content = dark ? '#0e0f13' : '#ffffff';
  };
  updateBrowserColor();
  window.setTrainerXTheme = value => {
    if(!themeOptions.includes(value))return;
    theme=value;
    save(key,value);
    applyTheme();
    updateBrowserColor();
  };
  window.addEventListener('storage',event=>{
    if(event.key===null || [presetKey,colorKeys.accent].includes(event.key))readColors();
    if(event.key===null || event.key===key){
      const saved=read(key);
      theme=themeOptions.includes(saved)?saved:null;
      applyTheme();
      updateBrowserColor();
    }
  });
  systemTheme.addEventListener('change',()=>{
    if(theme==='auto'){applyTheme();updateBrowserColor();}
  });
})();
