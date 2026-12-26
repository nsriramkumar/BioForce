// Phones always play sideways (landscape), like the Roblox game (StarterGui.ScreenOrientation = LandscapeSensor).
//  - Where the browser allows it (Android), PLAY or the button here goes full screen and turns the picture by itself.
//  - iPhones do not let a web page turn the screen, so an upright phone sees only this card until it is turned.
// Tablets and computers are left alone.
const FONT = "'Fredoka One','Fredoka',system-ui,sans-serif", INK = 'rgb(28,24,48)';
export const isPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
const upright = () => isPhone() && innerHeight > innerWidth;

export async function turnSideways() {
  if (!isPhone()) return false;
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('landscape');
    return true;
  } catch { return false; }   // not possible here (iPhone): the card asks the player to turn the phone
}

export function keepLandscape() {
  const card = document.createElement('div');
  card.id = 'bf-turn';
  card.style.cssText = `position:fixed;inset:0;z-index:1000;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;
    padding:24px;box-sizing:border-box;text-align:center;color:#fff;font-family:${FONT};touch-action:none;
    background:radial-gradient(circle at 50% 38%,#1f6a50,#071a14)`;
  card.innerHTML = `<style>@keyframes bf-turn{0%,20%{transform:rotate(0)}55%,85%{transform:rotate(90deg)}100%{transform:rotate(90deg);opacity:0}}
      @media (prefers-reduced-motion:reduce){#bf-turn .phone{animation:none!important;transform:rotate(90deg)}}</style>
    <div class="phone" aria-hidden="true" style="width:74px;height:128px;box-sizing:border-box;border:6px solid #fff;border-radius:16px;background:#2fa36f;
      display:flex;align-items:center;justify-content:center;font-size:36px;animation:bf-turn 2.4s ease-in-out infinite">🌿</div>
    <div style="font-size:30px;line-height:1.15">Turn your phone sideways</div>
    <div style="font:600 18px/1.4 Gotham,Montserrat,system-ui,sans-serif;color:#dff7e6;max-width:300px">BioForce is played with the phone on its side.</div>
    <button type="button" style="min-height:52px;padding:0 26px;border:3px solid ${INK};border-radius:18px;background:#ffd84a;color:${INK};font:22px ${FONT};cursor:pointer">Turn it for me</button>
    <div class="how" style="font:600 16px/1.4 Gotham,Montserrat,system-ui,sans-serif;color:#dff7e6;max-width:300px">Picture not turning? Switch off the rotation lock on your phone.</div>`;
  const button = card.querySelector('button');
  if (!document.documentElement.requestFullscreen || !screen.orientation?.lock) button.style.display = 'none';
  button.onclick = async () => { if (!await turnSideways()) button.style.display = 'none'; };
  document.body.appendChild(card);
  const check = () => {
    const on = upright();
    if (on && card.style.display === 'none') dispatchEvent(new Event('blur'));   // lets go of the joystick
    card.style.display = on ? 'flex' : 'none';
  };
  addEventListener('resize', check);
  addEventListener('orientationchange', () => setTimeout(check, 250));
  setInterval(check, 700);   // some phones report the turn late or not at all
  check();
}
