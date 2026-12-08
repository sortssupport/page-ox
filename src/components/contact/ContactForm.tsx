"use client";

import { useState, type FormEvent } from "react";
import { Copy, Mail } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { siteConfig } from "@/lib/site";

const TOPICS = ["General question", "Bug report", "Feature request", "Privacy question", "Business / advertising"] as const;

interface FormState {
  name: string;
  email: string;
  topic: string;
  message: string;
}

type Errors = Partial<Record<keyof FormState, string>>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
/** Browsers and mail clients truncate very long mailto links. */
const MAX_MAILTO_LENGTH = 1800;

function validate(values: FormState): Errors {
  const errors: Errors = {};
  if (values.name.trim().length < 2) errors.name = "Please enter your name.";
  if (!EMAIL_RE.test(values.email.trim())) errors.email = "Please enter a valid email address.";
  if (values.message.trim().length < 10) errors.message = "Please write at least a short message (10+ characters).";
  if (values.message.length > 3000) errors.message = "Please keep your message under 3000 characters.";
  return errors;
}

function compose(values: FormState) {
  const subject = `[${siteConfig.name}] ${values.topic}`;
  const body = `${values.message.trim()}\n\n--\n${values.name.trim()}\n${values.email.trim()}`;
  const href = `mailto:${siteConfig.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return { subject, body, href };
}

export function ContactForm() {
  const [values, setValues] = useState<FormState>({ name: "", email: "", topic: TOPICS[0], message: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [composed, setComposed] = useState<ReturnType<typeof compose> | null>(null);
  const [copied, setCopied] = useState<"ok" | "failed" | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
    setComposed(null);
    setCopied(null);
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    setCopied(null);
    if (Object.keys(found).length > 0) {
      setComposed(null);
      return;
    }
    const result = compose(values);
    setComposed(result);
    // Hand off to the visitor's email app. Nothing is sent until they press Send there.
    window.location.href = result.href;
  }

  async function copyEmail() {
    if (!composed) return;
    const text = `To: ${siteConfig.contactEmail}\nSubject: ${composed.subject}\n\n${composed.body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied("ok");
    } catch {
      setCopied("failed");
    }
  }

  const tooLong = composed ? composed.href.length > MAX_MAILTO_LENGTH : false;

  return (
    <div>
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Input
            label="Your name"
            name="name"
            autoComplete="name"
            value={values.name}
            onChange={(e) => update("name", e.target.value)}
            error={errors.name}
            required
          />
          <Input
            label="Your email"
            name="email"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={(e) => update("email", e.target.value)}
            error={errors.email}
            required
          />
        </div>

        <div>
          <label htmlFor="contact-topic" className="mb-1.5 block text-sm font-semibold text-navy">
            Topic
          </label>
          <select
            id="contact-topic"
            value={values.topic}
            onChange={(e) => update("topic", e.target.value)}
            className="h-11 w-full rounded-xl border border-border-strong bg-white px-3 text-sm text-navy transition-all focus:border-blue focus:ring-4 focus:ring-blue/15 focus:outline-none"
          >
            {TOPICS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="contact-message" className="mb-1.5 block text-sm font-semibold text-navy">
            Message
          </label>
          <textarea
            id="contact-message"
            rows={7}
            value={values.message}
            onChange={(e) => update("message", e.target.value)}
            aria-invalid={errors.message ? true : undefined}
            aria-describedby="contact-message-desc"
            className={`w-full rounded-xl border bg-white px-3.5 py-3 text-sm leading-relaxed text-navy placeholder:text-muted/70 transition-all focus:ring-4 focus:outline-none ${
              errors.message
                ? "border-error focus:border-error focus:ring-error/15"
                : "border-border-strong focus:border-blue focus:ring-blue/15"
            }`}
            placeholder="How can we help? Please do not include confidential document contents."
          />
          <p id="contact-message-desc" className={`mt-1.5 text-xs ${errors.message ? "text-error" : "text-muted"}`}>
            {errors.message ?? `${values.message.length}/3000 characters`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" leftIcon={<Mail className="size-4" aria-hidden="true" />}>
            Open in my email app
          </Button>
          <p className="text-sm text-muted">
            This opens your email program with the message filled in. Nothing is sent until you press Send there.
          </p>
        </div>
      </form>

      {composed && (
        <div className="mt-8 space-y-4" aria-live="polite">
          <Alert variant="info" title="Your email is ready - it has not been sent yet">
            We tried to open your email app. If nothing opened, copy the message below and send it to{" "}
            <a className="font-semibold text-blue hover:underline" href={`mailto:${siteConfig.contactEmail}`}>
              {siteConfig.contactEmail}
            </a>{" "}
            from any email account.
          </Alert>
          {tooLong && (
            <Alert variant="warning" title="Long message">
              Some email apps cut off very long links. Use &quot;Copy message&quot; below to be safe.
            </Alert>
          )}
          <div className="rounded-2xl border border-border bg-surface p-5 text-sm">
            <dl className="space-y-1.5">
              <div className="flex gap-2">
                <dt className="w-16 shrink-0 font-semibold text-navy">To</dt>
                <dd className="text-navy-soft">{siteConfig.contactEmail}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-16 shrink-0 font-semibold text-navy">Subject</dt>
                <dd className="text-navy-soft">{composed.subject}</dd>
              </div>
            </dl>
            <pre className="mt-4 font-sans leading-relaxed whitespace-pre-wrap text-navy-soft">{composed.body}</pre>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="outline" onClick={copyEmail} leftIcon={<Copy className="size-4" aria-hidden="true" />}>
              Copy message
            </Button>
            <Button href={composed.href} variant="ghost">
              Try email app again
            </Button>
            {copied === "ok" && <span className="text-sm font-semibold text-success">Copied to clipboard.</span>}
            {copied === "failed" && (
              <span className="text-sm font-semibold text-error">
                Could not copy automatically - please select the text above.
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
