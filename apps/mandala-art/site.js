(function () {
  // Mobile Navigation Drawer Toggle
  var navToggle = document.getElementById('mobile-nav-toggle');
  var navMenu = document.getElementById('primary-nav');
  if (navToggle && navMenu) {
    navToggle.addEventListener('click', function () {
      var expanded = navToggle.getAttribute('aria-expanded') === 'true';
      navToggle.setAttribute('aria-expanded', expanded ? 'false' : 'true');
      navMenu.classList.toggle('is-open', !expanded);
    });
    navMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        navToggle.setAttribute('aria-expanded', 'false');
        navMenu.classList.remove('is-open');
      });
    });
  }


  // Interactive Tap-to-Color Mandala Preview (Home page only)
  var svgEl = document.getElementById('mandala-canvas');
  if (!svgEl) return;

  var activeColor = '#0e3d2c';
  var defaults = {
    outer: '#ece5d3',
    mid: '#d9c9a6',
    inner: '#0e3d2c',
    core: '#0e7a4f',
  };

  var swatches = document.querySelectorAll('.swatch[data-color]');
  swatches.forEach(function (btn) {
    btn.addEventListener('click', function () {
      activeColor = btn.getAttribute('data-color') || '#0e3d2c';
      swatches.forEach(function (s) {
        s.setAttribute('aria-pressed', s === btn ? 'true' : 'false');
      });
    });
  });

  document.querySelectorAll('[data-ring]').forEach(function (ring) {
    ring.addEventListener('click', function () {
      ring.setAttribute('fill', activeColor);
    });
  });

  // 3-Pattern Template Switcher
  var patternBtns = document.querySelectorAll('.pattern-btn[data-pattern]');
  var patternGroups = document.querySelectorAll('.mandala-pattern-layer[data-pattern-group]');
  patternBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-pattern');
      patternBtns.forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
      patternGroups.forEach(function (g) {
        var isMatch = g.getAttribute('data-pattern-group') === target;
        g.style.display = isMatch ? 'inline' : 'none';
      });
    });
  });

  // Reset Current Colors
  var resetBtn = document.getElementById('reset-mandala');
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      Object.keys(defaults).forEach(function (key) {
        document.querySelectorAll('[data-ring="' + key + '"]').forEach(function (el) {
          el.setAttribute('fill', defaults[key]);
        });
      });
    });
  }

  // Render SVG Artwork to 1024x1024 PNG Blob
  function renderMandalaPngBlob(callback) {
    var clone = svgEl.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', '1024');
    clone.setAttribute('height', '1024');
    // Remove hidden pattern groups before serializing
    clone.querySelectorAll('.mandala-pattern-layer').forEach(function (layer) {
      if (layer.style.display === 'none') {
        layer.parentNode && layer.parentNode.removeChild(layer);
      }
    });

    var xml = new XMLSerializer().serializeToString(clone);
    var svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
    var url = URL.createObjectURL(svgBlob);
    var img = new Image();
    img.onload = function () {
      var canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 1024;
      var ctx = canvas.getContext('2d');
      if (ctx) {
        var grad = ctx.createRadialGradient(512, 512, 80, 512, 512, 512);
        grad.addColorStop(0, '#1e1532');
        grad.addColorStop(1, '#f4efe4');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1024, 1024);
        ctx.drawImage(img, 64, 64, 896, 896);
        canvas.toBlob(function (pngBlob) {
          URL.revokeObjectURL(url);
          callback(pngBlob);
        }, 'image/png');
      } else {
        URL.revokeObjectURL(url);
        callback(null);
      }
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      callback(null);
    };
    img.src = url;
  }

  // Download Colored Mandala as PNG
  var downloadBtn = document.getElementById('download-mandala');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', function () {
      var origLabel = downloadBtn.textContent;
      downloadBtn.textContent = 'Saving…';
      renderMandalaPngBlob(function (blob) {
        downloadBtn.textContent = origLabel;
        if (!blob) return;
        var pngUrl = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = pngUrl;
        a.download = 'mandala-art-creation.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(function () {
          URL.revokeObjectURL(pngUrl);
        }, 1200);
      });
    });
  }

  // Share Mandala Artwork or Portal Link
  var shareBtn = document.getElementById('share-mandala');
  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var shareUrl = 'https://samotech-mandala-art.web.app/';
      var shareTitle = 'My Mandala Art Creation — SamoTech Studio (Rated 3+)';
      var shareText = 'Just colored a custom symmetry mandala on Mandala Art by SamoTech!';
      if (navigator.share) {
        renderMandalaPngBlob(function (blob) {
          if (blob && navigator.canShare) {
            var file = new File([blob], 'mandala-art-creation.png', { type: 'image/png' });
            var fileData = { title: shareTitle, text: shareText, url: shareUrl, files: [file] };
            if (navigator.canShare(fileData)) {
              navigator.share(fileData).catch(function () {});
              return;
            }
          }
          navigator.share({ title: shareTitle, text: shareText, url: shareUrl }).catch(function () {});
        });
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(shareUrl).then(function () {
          var prev = shareBtn.textContent;
          shareBtn.textContent = 'Copied Link';
          setTimeout(function () {
            shareBtn.textContent = prev;
          }, 1600);
        });
      }
    });
  }
})();
