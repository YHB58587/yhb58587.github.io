/* ============ 作品数据 ============
   想换成自己的照片：修改下面的 file（路径）、title、cat 即可。
   cat 可选值：landscape(风光) / portrait(人像) / street(街拍) / architecture(建筑)
==================================== */
const photos = [
  { file: "1018.jpg", title: "山间云雾",   cat: "landscape" },
  { file: "1016.jpg", title: "静谧湖畔",   cat: "landscape" },
  { file: "1020.jpg", title: "旷野之光",   cat: "landscape" },
  { file: "1024.jpg", title: "远山呼唤",   cat: "landscape" },
  { file: "1039.jpg", title: "岁月的脸",   cat: "portrait"  },
  { file: "1043.jpg", title: "午后的光",   cat: "portrait"  },
  { file: "1050.jpg", title: "城市经纬",   cat: "street"    },
  { file: "1057.jpg", title: "街角回眸",   cat: "street"    },
  { file: "1060.jpg", title: "几何之美",   cat: "architecture" },
  { file: "1067.jpg", title: "钢铁森林",   cat: "architecture" },
  { file: "1015.jpg", title: "金色原野",   cat: "landscape" },
  { file: "1019.jpg", title: "水天一色",   cat: "landscape" },
  { file: "1022.jpg", title: "林间小径",   cat: "landscape" },
  { file: "1025.jpg", title: "海的呼吸",   cat: "landscape" },
  { file: "1044.jpg", title: "凝望",       cat: "portrait"  },
  { file: "1047.jpg", title: "光影侧影",   cat: "portrait"  },
  { file: "1053.jpg", title: "雨夜霓虹",   cat: "street"    },
  { file: "1059.jpg", title: "步履匆匆",   cat: "street"    },
  { file: "1062.jpg", title: "天空之镜",   cat: "architecture" },
  { file: "1069.jpg", title: "城市脉络",   cat: "architecture" },
];

const catNames = {
  landscape: "风光摄影",
  portrait: "人像摄影",
  street: "街头摄影",
  architecture: "建筑摄影",
};

// 图片基础路径：兼容子目录部署
const IMG_BASE = document.documentElement.getAttribute("data-img-base") || "images/";

const grid = document.getElementById("galleryGrid");
if (grid) {
  let observer;

  function renderGallery(list) {
    grid.innerHTML = "";
    list.forEach((photo) => {
      const item = document.createElement("figure");
      item.className = "gallery-item";
      item.dataset.index = photos.indexOf(photo);
      item.innerHTML = `
        <div class="img-wrap"><img src="${IMG_BASE}${photo.file}" alt="${photo.title}" loading="lazy"></div>
        <figcaption class="gallery-caption">
          <span>${catNames[photo.cat]}</span>
          <h3>${photo.title}</h3>
        </figcaption>`;
      grid.appendChild(item);
    });
    observeItems();
  }

  function observeItems() {
    if (observer) observer.disconnect();
    observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    document.querySelectorAll(".gallery-item").forEach(el => observer.observe(el));
  }

  renderGallery(photos);

  const filters = document.getElementById("filters");
  filters.addEventListener("click", (e) => {
    const btn = e.target.closest(".photo-filter");
    if (!btn) return;
    filters.querySelectorAll(".photo-filter").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const filter = btn.dataset.filter;
    const list = filter === "all" ? photos : photos.filter(p => p.cat === filter);
    renderGallery(list);
  });

  // 灯箱
  const lightbox = document.getElementById("lightbox");
  const lbImg = document.getElementById("lbImg");
  const lbCaption = document.getElementById("lbCaption");
  const lbCurrent = document.getElementById("lbCurrent");
  const lbTotal = document.getElementById("lbTotal");
  let currentIndex = 0;
  let visiblePhotos = photos.slice();

  function openLightbox(index) {
    currentIndex = index;
    const p = visiblePhotos[currentIndex];
    lbImg.src = `${IMG_BASE}${p.file}`;
    lbImg.alt = p.title;
    lbCaption.innerHTML = `<span>${catNames[p.cat]}</span>${p.title}`;
    lbCurrent.textContent = currentIndex + 1;
    lbTotal.textContent = visiblePhotos.length;
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }
  function closeLightbox() {
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }
  function showNext() {
    currentIndex = (currentIndex + 1) % visiblePhotos.length;
    openLightbox(currentIndex);
  }
  function showPrev() {
    currentIndex = (currentIndex - 1 + visiblePhotos.length) % visiblePhotos.length;
    openLightbox(currentIndex);
  }

  grid.addEventListener("click", (e) => {
    const item = e.target.closest(".gallery-item");
    if (!item) return;
    const originalIndex = Number(item.dataset.index);
    const f = filters.querySelector(".photo-filter.active").dataset.filter;
    visiblePhotos = f === "all" ? photos.slice() : photos.filter(p => p.cat === f);
    currentIndex = visiblePhotos.indexOf(photos[originalIndex]);
    openLightbox(currentIndex < 0 ? 0 : currentIndex);
  });

  document.getElementById("lbClose").addEventListener("click", closeLightbox);
  document.getElementById("lbNext").addEventListener("click", showNext);
  document.getElementById("lbPrev").addEventListener("click", showPrev);
  lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener("keydown", (e) => {
    if (!lightbox.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowRight") showNext();
    if (e.key === "ArrowLeft") showPrev();
  });

  // Hero 视差
  const heroBg = document.querySelector(".photo-hero-bg");
  window.addEventListener("scroll", () => {
    if (heroBg && window.scrollY < window.innerHeight) {
      heroBg.style.transform = `translateY(${window.scrollY * 0.35}px)`;
    }
  });
}
