const header = document.querySelector(".site-header")
const toggle = document.querySelector(".nav-toggle")
const nav = document.querySelector(".site-nav")
const year = document.querySelector("[data-year]")

if (year) {
  year.textContent = String(new Date().getFullYear())
}

const path = window.location.pathname.replace(/\.html$/, "").replace(/\/$/, "") || "/"
document.querySelectorAll(".site-nav a").forEach((link) => {
  const href = link.getAttribute("href")
  if (href === path) {
    link.setAttribute("aria-current", "page")
  }
})

function closeNav() {
  if (!toggle || !nav) return
  nav.classList.remove("is-open")
  toggle.setAttribute("aria-expanded", "false")
}

if (toggle && nav) {
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open")
    toggle.setAttribute("aria-expanded", String(open))
  })

  nav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeNav)
  })

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeNav()
  })

  document.addEventListener("click", (event) => {
    if (!header.contains(event.target)) closeNav()
  })
}
