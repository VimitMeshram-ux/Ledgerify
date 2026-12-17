(() => {
  const state = {
    customers: [],
    selectedId: null,
    selectedCustomer: null,
    filter: "all",
    search: "",
    useMemory: true,
    health: null,
  };

  const $ = (id) => document.getElementById(id);

  function formatINR(amount) {
    const val = Math.round(Number(amount || 0));
    return "₹" + val.toLocaleString("en-IN");
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message, type = "info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type === "success" ? "toast-success" : type === "error" ? "toast-error" : ""}`;
    toast.textContent = message;
    $("toastContainer").appendChild(toast);
    setTimeout(() => toast.remove(), 3400);
  }

  async function api(url, options = {}) {
    const resp = await fetch(url, {
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.detail || `Request failed (${resp.status})`);
    }
    return data;
  }

  async function loadHealth() {
    const health = await api("/api/health");
    state.health = health;
    const btn = $("statusBtn");
    const txt = $("statusText");
    if (health.hindsight_connected && health.groq_connected) {
      btn.classList.add("is-live");
      txt.textContent = "Live: Hindsight + Groq";
    } else if (health.hindsight_connected || health.groq_connected) {
      btn.classList.remove("is-live");
      txt.textContent = `Partial Live (${health.hindsight_connected ? "Hindsight" : "Groq"}) · Keys`;
    } else {
      btn.classList.remove("is-live");
      txt.textContent = "Demo Mode · Connect API Keys";
    }
    $("inputHindsightUrl").value = health.hindsight_url || "https://api.hindsight.vectorize.io";
  }

  function renderSummary(summary) {
    $("kpiOverdue").textContent = formatINR(summary.total_overdue);
    $("kpiOverdueSub").textContent = `${summary.overdue_accounts_count} of ${summary.total_accounts_count} accounts pending`;
    $("kpiCollected").textContent = formatINR(summary.total_collected);
    $("kpiDisputes").textContent = String(summary.disputed_accounts_count);
    $("kpiMemories").textContent = String(summary.total_memories_count);
  }

  function getFilteredCustomers() {
    const q = state.search.trim().toLowerCase();
    return state.customers.filter((c) => {
      if (state.filter === "overdue" && c.overdue_amount <= 0) return false;
      if (state.filter === "disputed" && !c.has_active_dispute) return false;
      if (state.filter === "settled" && c.overdue_amount > 0) return false;
      if (q) {
        const hay = `${c.name} ${c.contact_name} ${c.city} ${c.segment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function renderQueue() {
    const listEl = $("customerQueue");
    const items = getFilteredCustomers();
    $("queueCount").textContent = String(items.length);

    if (!items.length) {
      listEl.innerHTML = `<div class="queue-sub" style="padding:14px;text-align:center;">No customers match this filter.</div>`;
      return;
    }

    listEl.innerHTML = items
      .map((c) => {
        const isActive = c.id === state.selectedId;
        const rankText = c.chase_rank ? `#${c.chase_rank}` : "Paid";
        const rankClass = c.chase_rank && c.chase_rank <= 2 ? "queue-rank rank-top" : "queue-rank";
        const amtText = c.overdue_amount > 0 ? formatINR(c.overdue_amount) : "Settled";

        const tags = [];
        if (c.max_days_overdue > 0) {
          tags.push(`<span class="tag tag-danger">${c.max_days_overdue}d overdue</span>`);
        } else {
          tags.push(`<span class="tag tag-success">Settled</span>`);
        }
        if (c.has_active_dispute) {
          tags.push(`<span class="tag tag-warn">Dispute / Blocker</span>`);
        }
        tags.push(`<span class="tag tag-neutral">${c.interaction_count} memories</span>`);

        return `
          <div class="queue-item ${isActive ? "active" : ""}" data-id="${escapeHtml(c.id)}">
            <div class="queue-item-top">
              <div class="queue-name-row">
                <span class="${rankClass}">${escapeHtml(rankText)}</span>
                <span>${escapeHtml(c.name)}</span>
              </div>
              <span class="queue-amount">${escapeHtml(amtText)}</span>
            </div>
            <div class="queue-sub">${escapeHtml(c.contact_name)} · ${escapeHtml(c.city)}</div>
            <div class="queue-tags">${tags.join("")}</div>
          </div>
        `;
      })
      .join("");

    listEl.querySelectorAll(".queue-item").forEach((el) => {
      el.addEventListener("click", () => selectCustomer(el.dataset.id));
    });
  }

  function renderCustomerDetail(c) {
    if (!c) {
      $("emptyState").classList.remove("hidden");
      $("customerWorkspace").classList.add("hidden");
      return;
    }
    $("emptyState").classList.add("hidden");
    $("customerWorkspace").classList.remove("hidden");

    $("custRankBadge").textContent = c.chase_rank ? `#${c.chase_rank} Chase Today` : "Settled Account";
    $("custName").textContent = c.name;

    const priBadge = $("custPriorityBadge");
    priBadge.textContent = c.priority_level;
    priBadge.className = `priority-badge priority-${c.priority_level}`;

    $("custContact").textContent = c.contact_name;
    $("custPhone").textContent = c.phone;
    $("custEmail").textContent = c.email;
    $("custCity").textContent = c.city;
    $("custOverdue").textContent = formatINR(c.overdue_amount);
    $("custOverdue").style.color = c.overdue_amount > 0 ? "var(--danger)" : "var(--success)";
    $("custSegment").textContent = `${c.segment} · Credit Limit ${formatINR(c.credit_limit)}`;

    // Invoices
    const invEl = $("invoiceList");
    invEl.innerHTML = (c.invoices || [])
      .map((inv) => {
        const isPaid = inv.status === "paid" || inv.outstanding <= 0;
        return `
          <div class="invoice-card">
            <div>
              <div class="invoice-no">${escapeHtml(inv.invoice_no)}</div>
              <div class="invoice-meta">
                Due ${escapeHtml(inv.due_date)} ·
                ${isPaid ? `<span style="color:var(--success);font-weight:600;">Settled</span>` : `<span style="color:var(--danger);font-weight:600;">${inv.days_overdue}d overdue</span>`}
              </div>
              <div class="invoice-meta">${escapeHtml(inv.notes || "")}</div>
            </div>
            <div class="invoice-right">
              <span class="invoice-amt">${escapeHtml(formatINR(isPaid ? inv.amount : inv.outstanding))}</span>
              ${
                isPaid
                  ? `<span class="tag tag-success">Paid</span>`
                  : `<button class="btn btn-success-outline btn-xs mark-paid-btn" data-invoice="${escapeHtml(inv.invoice_no)}" data-outstanding="${escapeHtml(inv.outstanding)}" type="button">Record Payment</button>`
              }
            </div>
          </div>
        `;
      })
      .join("");

    invEl.querySelectorAll(".mark-paid-btn").forEach((btn) => {
      btn.addEventListener("click", () =>
        openPaymentModal(btn.dataset.invoice, Number(btn.dataset.outstanding || 0))
      );
    });

    // Timeline
    const inters = c.interactions || [];
    $("timelineCount").textContent = String(inters.length);
    $("interactionTimeline").innerHTML = inters.length
      ? inters
          .map((inter) => {
            const outcomeClass =
              inter.outcome === "paid" || inter.outcome === "partial_paid"
                ? "tag-success"
                : inter.outcome === "dispute" || inter.outcome === "no_reply"
                ? "tag-danger"
                : "tag-neutral";
            const hsBadge = inter.retained_in_hindsight
              ? `<span class="tag tag-success">Hindsight Synced</span>`
              : "";
            return `
              <div class="timeline-item">
                <div class="timeline-top">
                  <div class="timeline-badges">
                    <span class="tag tag-neutral">${escapeHtml(inter.channel)}</span>
                    <span class="tag ${outcomeClass}">${escapeHtml(inter.outcome)}</span>
                    <span class="tag tag-neutral">tone: ${escapeHtml(inter.tone)}</span>
                    ${hsBadge}
                  </div>
                  <span class="timeline-date">${escapeHtml(inter.date)}</span>
                </div>
                <p class="timeline-summary">${escapeHtml(inter.summary)}</p>
              </div>
            `;
          })
          .join("")
      : `<div class="queue-sub">No interactions recorded yet. Log a note on the left to teach the agent!</div>`;
  }

  function renderDraftResult(res) {
    $("draftChannel").textContent = res.recommended_channel || "—";
    $("draftTone").textContent = res.recommended_tone || "—";
    $("draftTime").textContent = res.best_time || "—";
    $("draftEngine").textContent = res.model_used || "—";
    $("draftHeadline").textContent = res.strategy_headline || "";
    $("draftSubject").textContent = `Subject: ${res.subject || "Follow-up"}`;
    $("draftTextarea").value = res.draft_message || "";

    const warnings = res.warnings || [];
    if (warnings.length) {
      $("draftWarningsBox").classList.remove("hidden");
      $("draftWarningsList").innerHTML = warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join("");
    } else {
      $("draftWarningsBox").classList.add("hidden");
    }

    const reasons = res.reasoning || [];
    $("draftReasoning").innerHTML = reasons.map((r) => `<li>${escapeHtml(r)}</li>`).join("");

    $("recalledSourceBadge").textContent = res.memory_source || "disabled";
    const recalled = res.recalled_memories || [];
    $("recalledList").innerHTML = recalled.length
      ? recalled.map((m) => `<div class="recalled-item">${escapeHtml(m.text)}</div>`).join("")
      : `<div class="recalled-item">Memory is OFF — no customer history was recalled.</div>`;
  }

  function renderReflection(res) {
    $("reflectCard").classList.remove("hidden");
    $("reflectHeadline").textContent = res.headline || "Customer Behavioral Playbook";
    $("reflectSourceBadge").textContent = res.source || "reflect";
    $("reflectSummary").textContent = res.summary || "";
    $("reflectBestChannel").textContent = res.best_channel || "—";
    $("reflectAvoid").textContent = res.avoid_channel || "—";
    $("reflectRhythm").textContent = res.payment_rhythm || "—";
    $("reflectBlockers").innerHTML = (res.blockers || [])
      .map((b) => `<li>${escapeHtml(b)}</li>`)
      .join("");
    $("reflectPlaybook").innerHTML = (res.playbook_steps || [])
      .map((p) => `<li>${escapeHtml(p)}</li>`)
      .join("");
  }

  async function selectCustomer(customerId, shouldDraft = true) {
    state.selectedId = customerId;
    $("reflectCard").classList.add("hidden");
    renderQueue();
    const detail = await api(`/api/customers/${encodeURIComponent(customerId)}`);
    state.selectedCustomer = detail;
    renderCustomerDetail(detail);
    if (shouldDraft) {
      await runDraft();
    }
  }

  async function runDraft() {
    if (!state.selectedId) return;
    $("draftLoading").classList.remove("hidden");
    $("draftBtn").disabled = true;
    try {
      const res = await api(`/api/customers/${encodeURIComponent(state.selectedId)}/draft`, {
        method: "POST",
        body: JSON.stringify({
          use_memory: state.useMemory,
          extra_instruction: $("extraInstructionInput").value.trim(),
        }),
      });
      renderDraftResult(res);
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      $("draftLoading").classList.add("hidden");
      $("draftBtn").disabled = false;
    }
  }

  async function handleReflect() {
    if (!state.selectedId) return;
    const btn = $("reflectBtn");
    btn.disabled = true;
    btn.textContent = "Reflecting…";
    try {
      const res = await api(`/api/customers/${encodeURIComponent(state.selectedId)}/reflect`, {
        method: "POST",
      });
      renderReflection(res);
      showToast("Synthesized customer behavioral insights", "success");
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "✦ What Have We Learned? (Reflect)";
    }
  }

  async function handleLogInteraction(e) {
    e.preventDefault();
    if (!state.selectedId) return;
    const summary = $("noteSummary").value.trim();
    if (!summary) return;

    const btn = $("saveNoteBtn");
    btn.disabled = true;
    btn.textContent = "Retaining…";
    try {
      const res = await api(`/api/customers/${encodeURIComponent(state.selectedId)}/interactions`, {
        method: "POST",
        body: JSON.stringify({
          channel: $("noteChannel").value,
          outcome: $("noteOutcome").value,
          tone: $("noteTone").value,
          summary,
        }),
      });
      state.customers = res.customers;
      state.selectedCustomer = res.customer;
      renderSummary(res.summary);
      renderQueue();
      renderCustomerDetail(res.customer);
      $("noteSummary").value = "";
      const retainedMsg = res.retain && res.retain.stored_in_hindsight
        ? "Saved & retained in Hindsight Cloud! Re-drafting..."
        : "Saved to memory timeline! Re-drafting...";
      showToast(retainedMsg, "success");
      await runDraft();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Save & Retain to Memory";
    }
  }

  function openPaymentModal(invoiceNo, outstanding) {
    $("payInvoiceNo").value = invoiceNo;
    $("payAmountInput").value = String(Math.round(outstanding));
    $("payAmountInput").max = String(Math.round(outstanding));
    $("payNoteInput").value = "";
    $("paymentModalDesc").textContent =
      `Invoice ${invoiceNo} has ${formatINR(outstanding)} outstanding. Enter full or partial amount received.`;
    $("paymentModal").classList.remove("hidden");
  }

  async function handlePaymentSubmit(e) {
    e.preventDefault();
    const invoiceNo = $("payInvoiceNo").value;
    const amount = Number($("payAmountInput").value);
    const note = $("payNoteInput").value.trim();
    if (!invoiceNo || amount <= 0) return;

    try {
      const res = await api(`/api/invoices/${encodeURIComponent(invoiceNo)}/pay`, {
        method: "POST",
        body: JSON.stringify({ payment_amount: amount, note }),
      });
      $("paymentModal").classList.add("hidden");
      state.customers = res.customers;
      state.selectedCustomer = res.customer;
      renderSummary(res.summary);
      renderQueue();
      renderCustomerDetail(res.customer);
      const statusLabel = res.invoice.status === "paid" ? "settled in full" : "updated with partial payment";
      showToast(`Invoice ${invoiceNo} ${statusLabel}`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  function applyTheme(theme) {
    if (theme === "dark") {
      document.body.setAttribute("data-theme", "dark");
      $("themeToggleBtn").textContent = "Light Mode";
    } else {
      document.body.removeAttribute("data-theme");
      $("themeToggleBtn").textContent = "Dark Mode";
    }
    try {
      localStorage.setItem("ledgerify_theme", theme);
    } catch {
      // ignore storage errors
    }
  }

  async function loadDashboard(preferredId = null) {
    const data = await api("/api/dashboard");
    state.customers = data.customers;
    renderSummary(data.summary);

    const targetId =
      preferredId && state.customers.some((c) => c.id === preferredId)
        ? preferredId
        : state.customers.some((c) => c.id === "sri-balaji-traders")
        ? "sri-balaji-traders"
        : state.customers[0]?.id || null;

    if (targetId) {
      await selectCustomer(targetId, true);
    } else {
      renderQueue();
      renderCustomerDetail(null);
    }
  }

  function bindEvents() {
    $("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderQueue();
    });

    document.querySelectorAll(".filter-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".filter-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        state.filter = tab.dataset.filter;
        renderQueue();
      });
    });

    $("memoryToggleBtn").addEventListener("click", async () => {
      state.useMemory = !state.useMemory;
      const btn = $("memoryToggleBtn");
      btn.classList.toggle("is-on", state.useMemory);
      btn.setAttribute("aria-pressed", String(state.useMemory));
      $("memoryToggleLabel").textContent = state.useMemory ? "ON" : "OFF";
      await runDraft();
    });

    $("draftBtn").addEventListener("click", runDraft);
    $("reflectBtn").addEventListener("click", handleReflect);
    $("interactionForm").addEventListener("submit", handleLogInteraction);

    $("copyDraftBtn").addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText($("draftTextarea").value);
        showToast("Copied follow-up draft to clipboard", "success");
      } catch {
        showToast("Select and copy the text manually", "error");
      }
    });

    $("sendWhatsappBtn").addEventListener("click", () => {
      const c = state.selectedCustomer;
      if (!c) return;
      const digits = String(c.phone || "").replace(/\D/g, "");
      const text = encodeURIComponent($("draftTextarea").value);
      window.open(`https://wa.me/${digits}?text=${text}`, "_blank", "noopener,noreferrer");
    });

    $("sendEmailBtn").addEventListener("click", () => {
      const c = state.selectedCustomer;
      if (!c) return;
      const subject = encodeURIComponent($("draftSubject").textContent.replace(/^Subject:\s*/i, ""));
      const body = encodeURIComponent($("draftTextarea").value);
      window.location.href = `mailto:${encodeURIComponent(c.email)}?subject=${subject}&body=${body}`;
    });

    $("logSentBtn").addEventListener("click", async () => {
      if (!state.selectedId) return;
      const channel = $("draftChannel").textContent || "WhatsApp";
      const tone = $("draftTone").textContent || "friendly";
      const snippet = $("draftTextarea").value.trim().slice(0, 220);
      try {
        const res = await api(`/api/customers/${encodeURIComponent(state.selectedId)}/interactions`, {
          method: "POST",
          body: JSON.stringify({
            channel,
            outcome: "promise",
            tone: tone.toLowerCase().includes("firm") ? "firm" : "friendly",
            summary: `Sent follow-up via ${channel}: "${snippet}${snippet.length >= 220 ? "..." : ""}"`,
          }),
        });
        state.customers = res.customers;
        state.selectedCustomer = res.customer;
        renderSummary(res.summary);
        renderQueue();
        renderCustomerDetail(res.customer);
        showToast(`Logged ${channel} follow-up to memory`, "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    $("themeToggleBtn").addEventListener("click", () => {
      const next = document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
    });

    // Payment Modal
    $("closePaymentModal").addEventListener("click", () => $("paymentModal").classList.add("hidden"));
    $("cancelPaymentBtn").addEventListener("click", () => $("paymentModal").classList.add("hidden"));
    $("paymentForm").addEventListener("submit", handlePaymentSubmit);

    $("fillGstDemoBtn").addEventListener("click", () => {
      $("noteChannel").value = "Phone Call";
      $("noteOutcome").value = "dispute";
      $("noteTone").value = "neutral";
      $("noteSummary").value =
        "Ramesh says the GST number on INV-2041 is wrong and needs the corrected invoice copy before releasing payment.";
      $("noteSummary").focus();
    });

    $("resetDemoBtn").addEventListener("click", async () => {
      $("resetDemoBtn").disabled = true;
      try {
        const res = await api("/api/demo/reset", { method: "POST" });
        state.customers = res.customers;
        renderSummary(res.summary);
        await selectCustomer("sri-balaji-traders", true);
        showToast("Demo data reset cleanly", "success");
      } catch (err) {
        showToast(err.message, "error");
      } finally {
        $("resetDemoBtn").disabled = false;
      }
    });

    // Keys Modal
    $("statusBtn").addEventListener("click", () => $("keysModal").classList.remove("hidden"));
    $("closeKeysModal").addEventListener("click", () => $("keysModal").classList.add("hidden"));
    $("cancelKeysBtn").addEventListener("click", () => $("keysModal").classList.add("hidden"));
    $("keysForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api("/api/settings/keys", {
          method: "POST",
          body: JSON.stringify({
            hindsight_api_key: $("inputHindsightKey").value.trim() || null,
            hindsight_url: $("inputHindsightUrl").value.trim() || null,
            groq_api_key: $("inputGroqKey").value.trim() || null,
          }),
        });
        $("keysModal").classList.add("hidden");
        $("inputHindsightKey").value = "";
        $("inputGroqKey").value = "";
        await loadHealth();
        showToast("API keys saved and active", "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    // Add Customer Modal
    $("addCustomerBtn").addEventListener("click", () => $("addCustomerModal").classList.remove("hidden"));
    $("closeAddCustModal").addEventListener("click", () => $("addCustomerModal").classList.add("hidden"));
    $("cancelAddCustBtn").addEventListener("click", () => $("addCustomerModal").classList.add("hidden"));
    $("addCustomerForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const res = await api("/api/customers", {
          method: "POST",
          body: JSON.stringify({
            name: $("newCustName").value.trim(),
            contact_name: $("newCustContact").value.trim(),
            phone: $("newCustPhone").value.trim(),
            city: $("newCustCity").value.trim(),
            invoice_no: $("newInvNo").value.trim(),
            amount: Number($("newInvAmount").value),
            days_overdue: Number($("newInvDays").value),
          }),
        });
        $("addCustomerModal").classList.add("hidden");
        $("addCustomerForm").reset();
        state.customers = res.customers;
        renderSummary(res.summary);
        await selectCustomer(res.customer.id, true);
        showToast(`Added ${res.customer.name}`, "success");
      } catch (err) {
        showToast(err.message, "error");
      }
    });
  }

  async function init() {
    let savedTheme = "light";
    try {
      savedTheme = localStorage.getItem("ledgerify_theme") || localStorage.getItem("vasool_theme") || "light";
    } catch {
      savedTheme = "light";
    }
    applyTheme(savedTheme);
    bindEvents();
    try {
      await loadHealth();
      await loadDashboard();
    } catch (err) {
      showToast(`Failed to initialize: ${err.message}`, "error");
    }
  }

  init();
})();
