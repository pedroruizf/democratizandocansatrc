/* ===== Selector de idioma =====
   Las páginas están escritas una sola vez, en castellano. Al elegir otro idioma, este programa cambia
   cada texto por su traducción (content/resources/idiomas/xx.js) antes de que se dibuje la página.
   Lo que no tiene traducción (un texto nuevo o cambiado) se ve en castellano. */
var cansatIdioma = {
    BASE: 'es',
    IDIOMAS: {
        es: 'Español',
        en: 'English',
        fr: 'Français',
        ca: 'Català',
        it: 'Italiano',
    },
    ELEGIR: { es: 'Cambiar de idioma', en: 'Change language', fr: 'Changer de langue', ca: "Canviar d'idioma", it: 'Cambia lingua' },
    tema: (function () {
        var s = document.currentScript;
        return s ? s.src.replace(/[^/]*$/, '') : 'theme/';
    })(),
    actual: 'es',
    faltan: {},
    hecho: false,

    /* --- Qué idioma toca: el de la dirección (?lang=fr), el elegido en esta pestaña o castellano --- */
    preparar: function () {
        var m = /[?&]lang=([a-z]{2})\b/.exec(location.search);
        var l = m && this.IDIOMAS[m[1]] ? m[1] : null;
        try {
            if (l) sessionStorage.setItem('cansatIdioma', l);
            else l = sessionStorage.getItem('cansatIdioma');
        } catch (e) { /* sin almacenamiento: basta con la dirección */ }
        this.actual = this.IDIOMAS[l] ? l : this.BASE;
        if (this.actual !== this.BASE) {
            document.documentElement.classList.add('cs-idioma-espera');
            document.write('<script src="' + this.tema + '../content/resources/idiomas/' + this.actual + '.js"><\/script>');
        }
        var yo = this;
        document.addEventListener('readystatechange', function () { yo.iniciar(); });
    },
    iniciar: function () {
        if (this.hecho || !document.body) return;
        this.hecho = true;
        var h = document.documentElement;
        try {
            if (this.actual !== this.BASE) {
                this.T = window.cansatTraduccion;
                if (this.T) this.pagina();
                else this.actual = this.BASE;
            }
            h.lang = this.actual;
            h.classList.add('cs-' + this.actual);
            this.enlaces();
            this.boton();
        } finally {
            h.classList.remove('cs-idioma-espera');
        }
    },

    /* --- Traductor de HTML --- */
    BLOQUE: ' p li ul ol div table tbody thead tr td th h1 h2 h3 h4 h5 h6 br hr section article header footer nav main dl dt dd figure figcaption iframe form fieldset legend button option select label title head body html meta link blockquote pre aside video source audio input textarea canvas details summary ',
    MATE: /\\\(.*?\\\)/g,
    texto: function (h) {
        var t = this.caja || (this.caja = document.createElement('textarea'));
        if (h.indexOf('&') < 0) return h;
        t.innerHTML = h;
        return t.value;
    },
    escapa: function (t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); },
    busca: function (t) {
        var d = this.T.textos;
        return Object.prototype.hasOwnProperty.call(d, t) ? d[t] : null;
    },
    etiqueta: function (t) {
        var yo = this;
        t = t.replace(/\b(alt|title|value|data-text-a|data-text-b)="([^"]*)"/g, function (m, a, v) {
            var k = yo.texto(v);
            var n = yo.T.rotulos[k] || yo.busca(k);
            return n ? a + '="' + yo.escapa(n).replace(/"/g, '&quot;') + '"' : m;
        });
        var medida = null;
        t = t.replace(/(content\/resources\/)([^"]+)/g, function (m, r, f) {
            var n;
            try { n = decodeURIComponent(yo.texto(f)); } catch (e) { return m; }
            if (!(n in yo.T.archivos)) return m;
            var a = yo.T.archivos[n]; // 0, o [ancho, alto], o [ancho, alto, carpeta del idioma]
            medida = a || medida;
            return r + 'idiomas/' + (a && a[2] || yo.T.carpeta) + '/' + f;
        });
        if (medida && /^<img /i.test(t)) {
            var ancho = /\bwidth="(\d+)"/.exec(t);
            if (ancho) t = t.replace(/\bwidth="\d+"/, 'width="' + medida[0] + '"').replace(/\bheight="\d+"/, 'height="' + medida[1] + '"');
        }
        return t;
    },
    html: function (h) {
        var yo = this;
        var dibujadas = {};
        // las fórmulas ya dibujadas vuelven a ser texto para poder buscar la frase entera
        h = h.replace(/<span class="exe-math-rendered" data-latex="([^"]*)">[\s\S]*?<\/svg>(?:\s*<math[\s\S]*?<\/math>)?<\/span>/g, function (m, l) {
            var t = yo.texto(l);
            dibujadas[t] = m;
            return yo.escapa(t);
        });
        var trozo = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>|<\/?([a-zA-Z][a-zA-Z0-9]*)[^>]*>/gi;
        var sal = [];
        var frase = [];
        var pos = 0;
        var m;
        var cierra = function () { if (frase.length) sal.push(yo.frase(frase)); frase = []; };
        while ((m = trozo.exec(h))) {
            if (m.index > pos) frase.push([0, h.slice(pos, m.index)]);
            pos = trozo.lastIndex;
            if (!m[2]) { cierra(); sal.push(m[0]); }
            else if (this.BLOQUE.indexOf(' ' + m[2].toLowerCase() + ' ') >= 0) { cierra(); sal.push(this.etiqueta(m[0])); }
            else frase.push([1, m[0]]);
        }
        if (pos < h.length) frase.push([0, h.slice(pos)]);
        cierra();
        return sal.join('').replace(this.MATE, function (f) {
            var t = yo.texto(f);
            return dibujadas[t] || yo.T.formulas[t] || f;
        });
    },
    frase: function (c) {
        var yo = this;
        var etq = function (x) { return x[0] ? yo.etiqueta(x[1]) : x[1]; };
        var letras = function (x) { return !x[0] && /\p{L}/u.test(yo.texto(x[1])); };
        var a = 0;
        var b = c.length;
        while (a < b && !letras(c[a])) a++;
        while (b > a && !letras(c[b - 1])) b--;
        if (a === b) return c.map(etq).join('');
        var tags = [];
        var s = c.slice(a, b).map(function (x) {
            if (!x[0]) return x[1];
            tags.push(x[1]);
            return '⟦' + tags.length + '⟧';
        }).join('');
        var ini = /^(?:\s|&nbsp;)*/.exec(s)[0];
        s = s.slice(ini.length);
        var fin = /(?:\s|&nbsp;)*$/.exec(s)[0];
        s = s.slice(0, s.length - fin.length);
        var clave = this.texto(s.replace(/(?:\s|&nbsp;)+/g, ' '));
        var t = this.busca(clave);
        if (t === null) {
            this.faltan[clave] = 1;
            return c.map(etq).join('');
        }
        t = this.escapa(t).replace(/⟦(\d+)⟧/g, function (m, n) { return tags[n - 1] ? yo.etiqueta(tags[n - 1]) : ''; });
        return c.slice(0, a).map(etq).join('') + ini + t + fin + c.slice(b).map(etq).join('');
    },

    /* --- Tras cada tabla con programas de steamakersblocks, qué significan sus variables y funciones --- */
    nombres: function () {
        var N = this.T.nombres;
        var yo = this;
        if (!N) return;
        var tablas = [];
        Array.prototype.forEach.call(document.querySelectorAll('main img[src*="/ab_"]'), function (i) {
            var t = i.closest('table') || i.closest('p');
            var p = N.programas[decodeURIComponent(i.getAttribute('src').replace(/^.*\//, ''))];
            if (!t || !p) return;
            var x = tablas.filter(function (y) { return y.t === t; })[0];
            if (!x) tablas.push(x = { t: t, n: [{}, {}] });
            // "leerSensores" y "leersensores" son el mismo nombre: van en una sola fila
            p.forEach(function (lista, k) {
                lista.forEach(function (v) {
                    var c = v.toLowerCase();
                    var f = x.n[k][c] || (x.n[k][c] = []);
                    if (f.indexOf(v) < 0) f.push(v);
                });
            });
        });
        tablas.forEach(function (x) {
            var h = '';
            [N.variables, N.funciones].forEach(function (significado, k) {
                var filas = Object.keys(x.n[k]).filter(function (c) { return significado[c]; });
                if (!filas.length) return;
                h += '<table><thead><tr><th scope="col">' + N.cabecera[k] + '</th><th scope="col">' + N.cabecera[2] + '</th></tr></thead><tbody>' + filas.map(function (c) {
                    return '<tr><td lang="es">' + x.n[k][c].map(yo.escapa).join(' / ') + '</td><td>' + yo.escapa(significado[c]) + '</td></tr>';
                }).join('') + '</tbody></table>';
            });
            var d = document.createElement('div');
            d.className = 'cs-nombres';
            d.innerHTML = '<p><strong>' + N.titulo + '</strong><br>' + N.nota + '</p><div>' + h + '</div>';
            x.t.parentNode.insertBefore(d, x.t.nextSibling);
        });
    },

    /* --- Página entera --- */
    pagina: function () {
        var yo = this;
        var T = this.T;
        var titulos = document.title.split(' | ');
        document.title = titulos.map(function (t) { return yo.busca(t) || t; }).join(' | ');
        // Se traduce por zonas; lo que ya está fuera del contenido lo pone eXeLearning
        Array.prototype.forEach.call(document.querySelectorAll('#siteNav, main, .package-title, .package-subtitle, #siteUserFooter, .nav-buttons'), function (e) {
            if (e.parentElement && e.parentElement.closest('main, #siteNav')) return;
            var n = yo.html(e.innerHTML);
            if (n !== e.innerHTML) e.innerHTML = n;
        });
        this.nombres();
        if (window.$exe_i18n) {
            var juegos = Object.assign({}, window.$exe_i18n.exeGames, T.exe.exeGames);
            Object.assign(window.$exe_i18n, T.exe);
            window.$exe_i18n.exeGames = juegos;
        }
        var pon = function (sel, txt) {
            Array.prototype.forEach.call(document.querySelectorAll(sel), function (e) { e.textContent = txt; });
        };
        pon('#skipNav', T.marco.saltar);
        [['left', T.exe.previous], ['right', T.exe.next]].forEach(function (x) {
            var e = document.querySelector('.nav-buttons .nav-button-' + x[0]);
            if (!e) return;
            if (e.tagName === 'A') e.title = x[1];
            e.firstElementChild.textContent = x[1];
        });
        Array.prototype.forEach.call(document.querySelectorAll('.box-toggle'), function (e) {
            e.title = T.exe.toggleContent;
            e.firstElementChild.textContent = T.exe.toggleContent;
        });
        pon('#packageLicense .license-label', T.marco.licencia);
        pon('#packageLicense a[href*="/by-sa/4.0"]', T.marco.ccbysa);
        var m = document.querySelector('#made-with-eXe a > span');
        if (m) m.innerHTML = T.marco.hecho + ' <span>(' + T.marco.ventana + ')</span>';
        // El buscador: sus textos se traducen la primera vez que se usa
        var b = document.getElementById('exe-client-search');
        if (b) {
            b.setAttribute('data-no-results-string', T.marco.sin);
            b.setAttribute('data-block-order-string', T.marco.caja);
            var busca = function (ev) {
                if (yo.buscador || !ev.target.closest || !ev.target.closest('#exe-client-search, #searchBarTogger')) return;
                yo.buscador = true;
                yo.indice(window.exeSearchData || {});
            };
            document.addEventListener('focusin', busca);
            document.addEventListener('pointerdown', busca);
        }
    },
    indice: function (d) {
        var yo = this;
        Object.keys(d).forEach(function (k) {
            var v = d[k];
            if (typeof v === 'object' && v) yo.indice(v);
            else if (typeof v !== 'string') return;
            else if (k === 'htmlView') d[k] = yo.html(v);
            else if (k === 'name') d[k] = yo.busca(v) || v;
        });
    },

    /* --- El idioma viaja en los enlaces entre páginas --- */
    enlaces: function () {
        var yo = this;
        var pon = function (ev) {
            var a = ev.target.closest && ev.target.closest('a[href]');
            if (!a || a.closest('#cambioIdioma')) return;
            var h = a.getAttribute('href');
            if (/^(#|[a-z][a-z0-9+.-]*:|\/\/)/i.test(h) || /content\/resources\//.test(h) || !/\.html?([?#]|$)/.test(h)) return;
            a.setAttribute('href', yo.direccion(h, yo.actual));
        };
        if (this.actual === this.BASE) return;
        document.addEventListener('pointerdown', pon, true);
        document.addEventListener('focusin', pon, true);
        document.addEventListener('click', pon, true);
        Array.prototype.forEach.call(document.querySelectorAll('#siteNav a[href], .nav-buttons a[href], main a[href]'), function (a) { pon({ target: a }); });
    },
    direccion: function (u, l) {
        var p = /^([^?#]*)(\?[^#]*)?(#.*)?$/.exec(u);
        var q = (p[2] || '').replace(/^\?/, '').split('&').filter(function (x) { return x && !/^lang=/.test(x); });
        q.push('lang=' + l);
        return p[1] + '?' + q.join('&') + (p[3] || '');
    },

    /* --- Bandera con el menú de idiomas --- */
    boton: function () {
        var yo = this;
        var cara = function (l, txt) {
            return '<img src="' + yo.tema + 'img/bandera_' + l + '.svg" alt="" width="30" height="20"><span>' + txt + '</span>';
        };
        var c = document.createElement('div');
        c.id = 'cambioIdioma';
        var b = document.createElement('button');
        b.type = 'button';
        b.title = this.ELEGIR[this.actual];
        b.setAttribute('aria-label', this.ELEGIR[this.actual] + ' (' + this.IDIOMAS[this.actual] + ')');
        b.setAttribute('aria-expanded', 'false');
        b.setAttribute('aria-controls', 'listaIdiomas');
        b.innerHTML = cara(this.actual, this.actual.toUpperCase());
        var u = document.createElement('ul');
        u.id = 'listaIdiomas';
        u.hidden = true;
        Object.keys(this.IDIOMAS).forEach(function (l) {
            var li = document.createElement('li');
            var a = document.createElement('a');
            a.href = yo.direccion(location.href, l);
            a.lang = l;
            a.hreflang = l;
            if (l === yo.actual) a.setAttribute('aria-current', 'true');
            a.innerHTML = cara(l, yo.IDIOMAS[l]);
            a.addEventListener('click', function () {
                try { sessionStorage.setItem('cansatIdioma', l); } catch (e) { /* va en la dirección */ }
            });
            li.appendChild(a);
            u.appendChild(li);
        });
        var abre = function (si) {
            u.hidden = !si;
            b.setAttribute('aria-expanded', String(si));
        };
        b.addEventListener('click', function () { abre(u.hidden); });
        document.addEventListener('click', function (ev) { if (!c.contains(ev.target)) abre(false); });
        c.addEventListener('focusout', function (ev) { if (ev.relatedTarget && !c.contains(ev.relatedTarget)) abre(false); });
        c.addEventListener('keydown', function (ev) {
            if (ev.key === 'Escape' && !u.hidden) { abre(false); b.focus(); }
        });
        c.appendChild(b);
        c.appendChild(u);
        var sitio = document.querySelector('.exe-web-site .nav-buttons');
        if (sitio) sitio.insertBefore(c, sitio.firstChild);
        else document.body.appendChild(c);
    },
};
cansatIdioma.preparar();

var myTheme = {
    init: function () {
        // Common functions
        if (this.inIframe()) $('body').addClass('in-iframe');
        if (!$('body').hasClass('exe-web-site')) return;
        // Add menu and search bar togglers
        var togglers =
            '\
            <button type="button" id="siteNavToggler" class="toggler" title="' +
            $exe_i18n.menu +
            '">\
                <span class="sr-av">' +
            $exe_i18n.menu +
            '</span>\
            </button>\
            <button type="button" id="searchBarTogger" class="toggler" title="' +
            $exe_i18n.search +
            '">\
                <span class="sr-av">' +
            $exe_i18n.search +
            '</span>\
            </button>\
        ';
        $('#siteNav').before(togglers);
        // Check the current NAV status
        var url = window.location.href;
        url = url.split('?');
        if (url.length > 1) {
            if (url[1].indexOf('nav=false') != -1) {
                $('body').addClass('siteNav-off');
                myTheme.params('add');
            }
        }
        // Menu toggler
        $('#siteNavToggler').on('click', function () {
            if (myTheme.isLowRes()) {
                $('#exe-client-search').hide();
                if ($('body').hasClass('siteNav-off')) {
                    $('body').removeClass('siteNav-off');
                } else {
                    if ($('#siteNav').isInViewport()) {
                        $('body').addClass('siteNav-off');
                        myTheme.params('add');
                    }
                }
            } else {
                $('body').toggleClass('siteNav-off');
                myTheme.params(
                    $('body').hasClass('siteNav-off') ? 'add' : 'remove'
                );
            }
        });
        // Search bar toggler
        $('#searchBarTogger').on('click', function () {
            var bar = $('#exe-client-search');
            if (bar.is(':visible')) {
                bar.hide();
            } else {
                if (myTheme.isLowRes()) {
                    $('body').addClass('siteNav-off');
                }
                bar.show();
                $('#exe-client-search-text').focus();
            }
        });
        // Fixed navigation
        $('#siteNav').wrap('<div id="sidebar-nav"></div>');
        myTheme.checkNav();
        $(window).bind('resize', function () {
            myTheme.checkNav();
        });
        // Search form
        this.searchForm();

        // mover .page-title dentro de .page-content
        this.movePageTitle();
    },
    inIframe: function () {
        try {
            return window.self !== window.top;
        } catch (e) {
            return true;
        }
    },
    searchForm: function () {
        $('#exe-client-search-text').attr('class', 'form-control');
    },
    isLowRes: function () {
        return $('#siteNav').css('float') == 'none';
    },
    checkNav: function () {
        var wrapper = $('#sidebar-nav');
        var navH = $('#siteNav > ul').height(); // Menu height
        navH = navH + 50;
        if (navH < $(window).height()) wrapper.addClass('fixed');
        else wrapper.removeClass('fixed');
    },
    param: function (e, act) {
        if (act == 'add') {
            var ref = e.href;
            var con = '?';
            if (ref.indexOf('.html?') != -1) con = '&';
            var param = 'nav=false';
            if (ref.indexOf(param) == -1) {
                ref += con + param;
                e.href = ref;
            }
        } else {
            // This will remove all params
            var ref = e.href;
            ref = ref.split('?');
            e.href = ref[0];
        }
    },
    params: function (act) {
        $('.nav-buttons a').each(function () {
            myTheme.param(this, act);
        });
    },

    // function that move the h2 outside the header
    movePageTitle: function () {
        const tryMove = () => {
            const $header = $('.main-header .page-header');
            const $title = $header.find('.page-title').first();

            // Search container of content
            let $content = $('.page-content').first();
            if (!$content.length)
                $content = $('.content, main .content').first();
            if (!$content.length) $content = $('#main, #content').first();
            if (!$content.length && $header.length)
                $content = $header.nextAll(':not(header)').first();
            if (!$content.length && $header.length) $content = $header.parent();

            if ($header.length && $title.length && $content.length) {
                $content.prepend($title); // move it to the start
                return true;
            }
            return false;
        };

        if (tryMove()) return;

        const observer = new MutationObserver(() => {
            if (tryMove()) observer.disconnect();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    },
    // 🔼
};

$(function () {
    myTheme.init();
});

$.fn.isInViewport = function () {
    var elementTop = $(this).offset().top;
    var elementBottom = elementTop + $(this).outerHeight();
    var viewportTop = $(window).scrollTop();
    var viewportBottom = viewportTop + $(window).height();
    return elementBottom > viewportTop && elementTop < viewportBottom;
};
