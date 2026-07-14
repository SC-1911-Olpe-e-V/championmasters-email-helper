<script setup lang="ts">
type PlaceholderType = 'text' | 'textarea' | 'email' | 'number';

interface PlaceholderDefinition {
  key: string;
  label: string;
  type: PlaceholderType;
  required: boolean;
  default?: string;
}

interface TemplateSummary {
  id: string;
  name: string;
  subject: string;
  placeholders: PlaceholderDefinition[];
}

const config = useRuntimeConfig();
const apiBase = config.public.apiBase as string;

const templates = ref<TemplateSummary[]>([]);
const selectedId = ref<string>('');
const recipient = ref<string>('');
const values = reactive<Record<string, string>>({});

const loading = ref<boolean>(true);
const loadError = ref<string>('');
const sending = ref<boolean>(false);
const status = ref<{ type: 'success' | 'error'; message: string } | null>(null);

const selectedTemplate = computed<TemplateSummary | undefined>(() =>
  templates.value.find((t) => t.id === selectedId.value),
);

// Renders a placeholder key wrapped in handlebars braces, e.g. "{{firstName}}".
// Built via concatenation so the Vue template parser doesn't choke on "{{".
function wrapKey(key: string): string {
  const open = '{{';
  const close = '}}';
  return open + key + close;
}

// Load all templates from the backend on mount (client-side).
onMounted(async () => {
  try {
    templates.value = await $fetch<TemplateSummary[]>('/templates', {
      baseURL: apiBase,
    });
    if (templates.value.length > 0) {
      selectedId.value = templates.value[0].id;
    }
  } catch (err) {
    loadError.value =
      `Backend nicht erreichbar unter ${apiBase}. Läuft der NestJS-Server? ` +
      `(${(err as Error).message})`;
  } finally {
    loading.value = false;
  }
});

// When the template changes, reset the placeholder values to their defaults.
watch(selectedTemplate, (tpl) => {
  status.value = null;
  for (const key of Object.keys(values)) {
    delete values[key];
  }
  if (!tpl) return;
  for (const p of tpl.placeholders) {
    values[p.key] = p.default ?? '';
  }
});

const canSend = computed<boolean>(() => {
  if (!selectedTemplate.value) return false;
  if (!recipient.value) return false;
  for (const p of selectedTemplate.value.placeholders) {
    if (p.required && !values[p.key]) return false;
  }
  return true;
});

async function send() {
  if (!selectedTemplate.value || !canSend.value) return;
  sending.value = true;
  status.value = null;

  try {
    const res = await $fetch<{
      messageId: string;
      to: string;
      recipientCount: number;
      subject: string;
    }>('/mail/send', {
        method: 'POST',
        baseURL: apiBase,
        body: {
          templateId: selectedTemplate.value.id,
          to: recipient.value,
          placeholders: { ...values },
        },
      },
    );
    const target =
      res.recipientCount > 1
        ? `${res.recipientCount} Empfänger (${res.to})`
        : res.to;
    status.value = {
      type: 'success',
      message: `E-Mail an ${target} gesendet — Betreff: „${res.subject}“`,
    };
  } catch (err: any) {
    const backendMsg =
      err?.data?.message ?? err?.message ?? 'Unbekannter Fehler';
    const msg = Array.isArray(backendMsg) ? backendMsg.join(', ') : backendMsg;
    status.value = { type: 'error', message: `Senden fehlgeschlagen: ${msg}` };
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <div class="page">
    <div class="card">
      <header class="header">
        <h1>Champion Masters — Email Helper</h1>
        <p class="subtitle">Template wählen, Platzhalter füllen, senden.</p>
      </header>

      <p v-if="loading" class="hint">Lade Templates …</p>
      <p v-else-if="loadError" class="banner error">{{ loadError }}</p>

      <form v-else @submit.prevent="send">
        <label class="field">
          <span class="label">Template</span>
          <select v-model="selectedId" class="input">
            <option v-for="t in templates" :key="t.id" :value="t.id">
              {{ t.name }}
            </option>
          </select>
        </label>

        <p v-if="selectedTemplate" class="subject-preview">
          <span class="label">Betreff:</span> {{ selectedTemplate.subject }}
        </p>

        <label class="field">
          <span class="label">Empfänger-Adresse(n)</span>
          <input
            v-model="recipient"
            class="input"
            type="text"
            placeholder="empfaenger@example.com; zweite@example.com"
            required
          />
          <span class="help">Mehrere Adressen mit Semikolon (;) trennen.</span>
        </label>

        <fieldset v-if="selectedTemplate" class="placeholders">
          <legend>Platzhalter</legend>
          <label
            v-for="p in selectedTemplate.placeholders"
            :key="p.key"
            class="field"
          >
            <span class="label">
              {{ p.label }}
              <span v-if="p.required" class="req">*</span>
              <code class="key">{{ wrapKey(p.key) }}</code>
            </span>

            <textarea
              v-if="p.type === 'textarea'"
              v-model="values[p.key]"
              class="input"
              rows="4"
            />
            <input
              v-else
              v-model="values[p.key]"
              class="input"
              :type="p.type === 'number' ? 'number' : p.type === 'email' ? 'email' : 'text'"
              :required="p.required"
            />
          </label>
        </fieldset>

        <button class="btn" type="submit" :disabled="!canSend || sending">
          {{ sending ? 'Sende …' : 'E-Mail senden' }}
        </button>

        <p
          v-if="status"
          class="banner"
          :class="status.type === 'success' ? 'success' : 'error'"
        >
          {{ status.message }}
        </p>
      </form>
    </div>
  </div>
</template>

<style>
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  background: #f4f5f7;
  color: #1f2933;
}
.page {
  min-height: 100vh;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 48px 16px;
}
.card {
  width: 100%;
  max-width: 560px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.08);
  padding: 32px;
}
.header h1 {
  margin: 0;
  font-size: 22px;
}
.subtitle {
  margin: 4px 0 24px;
  color: #7b8794;
  font-size: 14px;
}
.field {
  display: block;
  margin-bottom: 18px;
}
.label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
}
.req {
  color: #e12d39;
}
.key {
  font-weight: 400;
  color: #9aa5b1;
  font-size: 12px;
  margin-left: 4px;
}
.input {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #cbd2d9;
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
}
.input:focus {
  outline: none;
  border-color: #0b5fff;
  box-shadow: 0 0 0 3px rgba(11, 95, 255, 0.15);
}
.subject-preview {
  font-size: 13px;
  color: #52606d;
  background: #f0f4ff;
  padding: 10px 12px;
  border-radius: 8px;
  margin: -6px 0 18px;
}
.placeholders {
  border: 1px solid #e4e7eb;
  border-radius: 10px;
  padding: 18px 18px 2px;
  margin: 0 0 20px;
}
.placeholders legend {
  font-size: 13px;
  font-weight: 700;
  padding: 0 6px;
  color: #52606d;
}
.btn {
  width: 100%;
  padding: 12px 16px;
  background: #0b5fff;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
}
.btn:disabled {
  background: #9aa5b1;
  cursor: not-allowed;
}
.banner {
  margin: 18px 0 0;
  padding: 12px 14px;
  border-radius: 8px;
  font-size: 14px;
}
.banner.success {
  background: #e3f9e5;
  color: #0b6b2f;
}
.banner.error {
  background: #ffe3e3;
  color: #a61b1b;
}
.hint {
  color: #7b8794;
  font-size: 14px;
}
.help {
  display: block;
  margin-top: 5px;
  font-size: 12px;
  color: #9aa5b1;
}
</style>
