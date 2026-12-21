function unitCount(n) {
  return n + (n === 1 ? " serialized unit" : " serialized units");
}

// The copilot and the panel read the very same server classifications.
function assetAnswer({assets, counts}) {
  if (!assets.length) return [["No serialized purchases", "Ask for an asset register before estimating the installed base."]];
  const pending = assets.filter(a => a.status === "Unverified");
  const summary = counts.Installed + " of " + unitCount(assets.length) + " confirmed installed. " +
    counts.Retired + " retired, " + counts.Returned + " returned, " + counts.Unverified + " unverified.";
  const installed = assets.filter(a => a.status === "Installed");
  const results = [["Installed base", summary, "assets", installed]];
  for (const a of pending) results.push(["Check " + a.serial, a.reason, "assets", [a]]);
  return results;
}

function assetRow(asset, product) {
  const row = el("details", "", "unit");
  row.id = asset.id;
  const summary = el("summary");
  const model = el("span", product.name);
  model.append(el("em", product.sku + " · " + asset.serial));
  const state = el("span", asset.status, "state " + asset.status);
  summary.append(model, el("small", asset.id), state, icon("down"));

  const evidence = el("div", "", "evidence");
  const purchase = el("div", "Order · " + dateLabel(asset.fulfilled_on) + " · " + product.sku + " ");
  purchase.append(sourceLink("purchases", {id: asset.purchase_id}));
  evidence.append(purchase);
  for (const report of asset.reports) {
    evidence.append(el("div", "Field report " + report.id + " · " + dateLabel(report.observed_on) +
      " · " + report.reported_sku + " · " + report.status));
  }
  evidence.append(el("strong", asset.reason));
  if (asset.status === "Installed") {
    const link = el("button", "Review service coverage →", "link");
    link.onclick = () => openSource("coverage", asset.id);
    evidence.append(link);
  }
  row.append(summary, evidence);
  return row;
}

function assetPanel({products, assets, counts}, focusId) {
  const panel = el("section", "", "panel inventory");
  panel.id = "assets";
  panel.tabIndex = -1;
  const heading = el("div", "", "bar spread");
  heading.append(el("h2", "Installed base"));
  const toggle = el("button", "Product catalog", "link");
  const catalog = el("div", "", "catalog");
  catalog.hidden = true;
  catalog.id = "productCatalog";
  toggle.setAttribute("aria-controls", catalog.id);
  toggle.setAttribute("aria-expanded", "false");
  toggle.onclick = () => {
    catalog.hidden = !catalog.hidden;
    toggle.setAttribute("aria-expanded", String(!catalog.hidden));
    toggle.textContent = catalog.hidden ? "Product catalog" : "Close catalog";
  };
  heading.append(toggle);
  panel.append(heading, catalog);
  const lookup = new Map(products.map(p => [p.sku, p]));
  const select = el("select");
  select.setAttribute("aria-label", "Filter by product");
  select.add(new Option("All products", ""));
  for (const p of products) {
    const units = assets.filter(a => a.sku === p.sku);
    const verified = units.filter(a => a.status === "Installed").length;
    const item = el("button");
    item.append(el("b", p.name + " · " + p.sku), el("small", p.family),
      el("span", units.length ? verified + " of " + units.length + " confirmed installed" : "No units recorded"));
    item.disabled = !units.length;
    if (units.length) {
      select.add(new Option(p.name + " · " + p.sku, p.sku));
      item.onclick = () => { select.value = p.sku; filter("All"); };
    }
    catalog.append(item);
  }
  if (!assets.length) {
    panel.append(el("p", "No serialized purchases recorded. Request an asset register.", "hint"));
    return panel;
  }

  const headline = el("div", "", "asset-total");
  headline.append(el("b", counts.Installed), " of " + unitCount(assets.length) + " confirmed installed");
  const bar = el("div", "", "distribution");
  bar.setAttribute("aria-hidden", "true");
  const filters = el("div", "", "asset-filters");
  const list = el("div");
  const toolbar = el("div", "", "bar spread asset-tools");
  const title = el("h3");
  title.setAttribute("aria-live", "polite");
  toolbar.append(title, select);
  panel.append(headline, bar, filters, toolbar, list);

  function filter(status) {
    for (const btn of filters.children)
      btn.setAttribute("aria-pressed", String(btn.value === status));
    // Keep exceptions first. Server totals always refer to the entire account.
    const visible = assets.filter(a => (!select.value || select.value === a.sku) &&
      (status === "All" || a.status === status));
    visible.sort((a, b) => Number(b.status === "Unverified") - Number(a.status === "Unverified"));
    title.textContent = "Asset records (" + visible.length + ")";
    list.replaceChildren(...visible.map(a => assetRow(a, lookup.get(a.sku))));
    if (!visible.length) list.append(el("p", "No matching assets. Try another filter.", "hint"));
  }
  for (const [status, count] of Object.entries({All: assets.length, ...counts})) {
    const button = el("button", status + " " + count);
    button.value = status;
    if (status !== "All") {
      button.prepend(el("i", "", status));
      if (count) {
        const segment = el("div", "", status);
        segment.style.flexGrow = count;
        bar.append(segment);
      }
    }
    button.onclick = () => filter(status);
    filters.append(button);
  }
  select.onchange = () => filter("All");
  filter("All");
  if (focusId) {
    const target = Array.from(list.children).find(row => row.id === focusId);
    if (target) target.open = true;
  }
  return panel;
}
