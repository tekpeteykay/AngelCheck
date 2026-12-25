import { AnimatedLogo } from "@/components/AnimatedLogo";

// Runs before the first paint, so the app never flashes up ahead of the splash. The splash shows once each time the
// app is opened. In an ordinary browser tab it shows only on the front doors, so links in emails
// and the website's install button open straight away.
// data-splash on <html> switches it on (connect.css, .cx-splash); without it the splash stays hidden, so it can never block the app.
const start = `(function(){
var d=document.documentElement,el=document.getElementById("cx-splash"),l=location,p=l.pathname.replace(/\\/$/,"");
try{
if(!el||sessionStorage.getItem("ac-splash"))return;
sessionStorage.setItem("ac-splash","1");
}catch(e){return}
var app=matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
if(!app&&(l.search||p!=="/connect"&&p!=="/connect/sign-in"))return;
var bar=document.createElement("meta");
bar.name="theme-color";bar.content="#081540";document.head.prepend(bar);
d.dataset.splash="on";
function end(){bar.remove();delete d.dataset.splash}
el.addEventListener("animationend",function(e){if(e.target===el)end()});
el.addEventListener("click",function(){d.dataset.splash="skip"});
setTimeout(end,6000);
})()`;

/** The opening screen: the moving nav bar logo zooms in, its checkmark is drawn and the halo lights up. A tap skips it. */
export function Splash() {
  return (
    <>
      {/* Hidden here as well as in the CSS, because the offline page may load without its CSS. */}
      <div id="cx-splash" className="cx-splash" style={{ display: "none" }} aria-hidden>
        <div className="cx-splash-logo">
          <span className="cx-splash-halo" />
          <AnimatedLogo />
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: start }} />
    </>
  );
}
