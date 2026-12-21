uniform vec2 viewport;
uniform sampler2D kali, previous;
uniform float blend;
uniform bool useKali;
uniform float brightness;
uniform float roll;
uniform float distanceTraveled;
uniform float slow;
uniform float clock;
uniform float menu;
uniform float shock;

// pamiColor() y getPamiColor() se incorporan del shader del Vuela 2 en el build.
float stripe(float position, float width) {
    return 1. - smoothstep(width, width + max(fwidth(position), .0003), abs(position));
}
void main() {
    vec2 uv = (gl_FragCoord.xy - .5 * viewport) / min(viewport.x, viewport.y);
    float r = max(.002, length(uv));
    if (useKali) {
        vec3 art = texture2D(kali, gl_FragCoord.xy / viewport).rgb;
        if (blend<1.) art=mix(texture2D(previous,gl_FragCoord.xy/viewport).rgb,art,smoothstep(0.,1.,blend));
        float shade = mix(.69,.51,menu) - .19*exp(-95.*(r-.28)*(r-.28));
        art = mix(art, art.bgr * vec3(.6,1.5,1.2), slow*.52);
        vec3 bg = vec3(.026,.014,.067) + brightness * art * shade;
        bg += shock*vec3(.95,.02,.12)*smoothstep(.16,.69,r);
        gl_FragColor = vec4(bg,1.);
        return;
    }
    float depth = 10. / r;
    float a = atan(uv.y, uv.x) - roll;
    float u = (a + .33 * sin(.065 * depth + clock * .23)) / 6.2831853;
    float z = (depth + distanceTraveled) / 16.;
    float part = fract(z);
    float sector = fract(u * 16.);
    float edge = min(sector, 1. - sector);
    float fog = smoothstep(.04, .42, r);
    float amp = mix(.55, 1., menu);
    vec3 night = vec3(.035,.022,.107);
    vec3 cyan = vec3(.09,.84,1.);
    vec3 pink = vec3(1.,.105,.38);
    vec3 neon = mix(pink, cyan, .5 + .5*sin(floor(z)*2.1 + clock*.25));
    // La onda del fondo original se enrolla en coordenadas polares.
    float t = clock * .1;
    vec2 q = vec2(u*6.2831853, z*.063);
    float wave = sin(q.x + t * 1.1 + sin(q.y*10.-t+sin(q.y*10.+t*10.))*.1)*.5+.5;
    wave *= sin(q.y*3. + sin(q.x*20.+sin(q.y*1000.)*.1)*.4)*.5+.5;
    vec3 color = getPamiColor(.25 + wave - sin(r*10.+t)*.1);
    vec3 bg = night + (.035 + fog*.26)*color*amp;
    bg += vec3(.20,.03,.40) * (.22 + .75*pow(1.-min(1.,r),3.));
    bg += .16 * vec3(.17,.18,1.) * sin(3.14159*part) * fog;
    // Costillas, líneas que corren a lo largo de las paredes y carteles de luz.
    float rib = stripe(part - .25, .006);
    float glow = exp(-abs(part-.25)*24.);
    bg += neon * (rib*.94 + .55*glow + .2*stripe(part-.28,.002)) * fog;
    bg += mix(cyan,vec3(.7,.12,1.),step(.5,fract(u*8.))) * (.35*stripe(edge,.009) + .11*exp(-20.*edge))*fog;
    float leds = stripe(edge-.085,.035) * step(.3,part) * step(part,.92);
    bg += fog * leds * mix(neon, vec3(1.,.76,.05), step(.6, part))*.9;
    float checkers = mod(floor(u*80.) + floor(z*32.),2.);
    bg += vec3(.52,.37,.73)*step(.09,part)*step(part,.16)*checkers*fog;
    float streak = pow(.5+.5*cos(a*48.+sin(a*13.+clock*.45)),39.);
    bg += vec3(.4,.26,.99)*streak*fog*.28;
    // Luz del punto de fuga.
    bg += vec3(.1,.3,.69)*exp(-r*16.);
    bg += vec3(.54,.92,1.)*exp(-r*50.);
    bg += vec3(.46,.32,1.)*exp(-abs(uv.y)*230.-abs(uv.x)*10.);
    bg *= brightness;
    bg = mix(bg, bg.bgr * vec3(.6,1.5,1.2), slow*.52);
    bg *= 1. - .50*smoothstep(.59,1.12,r);
    bg += shock*vec3(.95,.02,.12)*smoothstep(.16,.69,r);
    gl_FragColor = vec4(bg, 1.);
}
