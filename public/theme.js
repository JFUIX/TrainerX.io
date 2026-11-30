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
  // Preserve saved colors from the previous preset picker.
  const legacyPresets = new Map([
    ['minimal-green','#235347'], ['steel-blue','#4a5c6a'], ['warm-earth','#beb5a9'],
    ['gold','#cc961f'], ['sky-blue','#1786b4'], ['lime','#8fb61f'],
    ['neon-green','#5dd62c'], ['purple-lime','#b6ff00']
  ]);
  const presetKey = 'tx-accent-preset-v2';
  const colors = {...defaults};
  const validColor = value => /^#[0-9a-f]{6}$/i.test(value);
  let selectedPreset;
  function applyAccent() {
    const color = selectedPreset ?? colors.accent;
    // The default gradient and its text color come from the effective appearance mode.
    if (!selectedPreset && color === defaults.accent) {
      root.style.removeProperty('--tx-selected-accent');
      root.style.removeProperty('--tx-selected-ink');
      root.style.removeProperty('--tx-selected-end');
      return;
    }
    const [r,g,b] = color.slice(1).match(/../g).map(hex => {
      const value = parseInt(hex,16) / 255;
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    });
    const lightInk = .2126*r + .7152*g + .0722*b < .179;
    root.style.setProperty('--tx-selected-accent',color);
    root.style.setProperty('--tx-selected-ink',lightInk ? '#fff' : '#000');
    root.style.setProperty('--tx-selected-end',`color-mix(in srgb,${color} 76%,${lightInk ? '#000' : '#fff'})`);
  }
  function readColors() {
    for (const type of Object.keys(colors)) {
      const saved = read(colorKeys[type]);
      colors[type] = validColor(saved) ? saved.toLowerCase() : defaults[type];
    }
    selectedPreset = legacyPresets.get(read(presetKey));
    applyAccent();
  }
  readColors();
  window.trainerXColors = {
    defaultAccent: defaults.accent,
    get: type => type === 'accent' ? selectedPreset ?? colors.accent : colors[type],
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
