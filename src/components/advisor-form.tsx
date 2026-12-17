import * as Dialog from "@radix-ui/react-dialog";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, CheckCircle2, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import { submitAdvisorEnquiry } from "@/lib/enquiries.functions";
import { enquirySchema } from "@/lib/enquiry-schema";

type OpenOptions = {
  college?: string;
  quizAnswers?: Record<string, string>;
  onSubmitted?: () => void;
};

const AdvisorFormContext = createContext<(options?: OpenOptions) => void>(() => undefined);

// Any button can call this to open the "Talk to an advisor" form.
export function useAdvisorForm() {
  return useContext(AdvisorFormContext);
}

const interests = [
  "Engineering & Technology",
  "Business & Management",
  "Medicine & Healthcare",
  "Design & Creative Arts",
  "Law & Public Policy",
  "Arts & Humanities",
  "Not sure yet",
];

const emptyValues = { name: "", phone: "", email: "", interest: "", message: "", trap: "" };
type Field = keyof typeof emptyValues;

export function AdvisorFormProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<OpenOptions>({});
  const [values, setValues] = useState(emptyValues);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [sent, setSent] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = useServerFn(submitAdvisorEnquiry);
  const mutation = useMutation({
    mutationFn: submit,
    onSuccess: (result) => {
      if (!result.ok) return setFailed(true);
      setSent(true);
      setValues(emptyValues);
      options.onSubmitted?.();
    },
    onError: () => setFailed(true),
  });

  const openForm = useCallback((next: OpenOptions = {}) => {
    setOptions(next);
    setSent(false);
    setFailed(false);
    setErrors({});
    setOpen(true);
  }, []);

  const setField = (field: Field) => (event: { target: { value: string } }) =>
    setValues((current) => ({ ...current, [field]: event.target.value }));

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (mutation.isPending) return;
    setFailed(false);
    const input = {
      ...values,
      ...(options.college ? { college: options.college } : {}),
      ...(options.quizAnswers && Object.keys(options.quizAnswers).length
        ? { quizAnswers: options.quizAnswers }
        : {}),
    };
    const parsed = enquirySchema.safeParse(input);
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && field in emptyValues && !next[field as Field])
          next[field as Field] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    mutation.mutate({ data: input });
  };

  const contextValue = useMemo(() => openForm, [openForm]);

  return (
    <AdvisorFormContext.Provider value={contextValue}>
      {children}
      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="adv-overlay" />
          <Dialog.Content className="adv-dialog">
            <div className="adv-sheet-handle" aria-hidden="true" />
            <Dialog.Close className="adv-close" aria-label="Close form">
              <X size={18} />
            </Dialog.Close>
            {sent ? (
              <div className="adv-success">
                <span className="adv-success-icon">
                  <CheckCircle2 size={26} />
                </span>
                <Dialog.Title className="adv-title">
                  Thank you. Your enquiry is with us.
                </Dialog.Title>
                <Dialog.Description className="adv-desc">
                  An advisor will get in touch with you on the phone number you shared.
                </Dialog.Description>
                <Dialog.Close className="button-primary adv-submit">Done</Dialog.Close>
              </div>
            ) : (
              <>
                <span className="adv-kicker">TALK TO AN ADVISOR</span>
                <Dialog.Title className="adv-title">
                  Let&rsquo;s find your <em>right fit.</em>
                </Dialog.Title>
                <Dialog.Description className="adv-desc">
                  {options.college
                    ? `Share your details and an advisor will contact you about ${options.college}.`
                    : "Share your details and an advisor will contact you."}
                </Dialog.Description>
                <form className="adv-form" onSubmit={onSubmit} noValidate>
                  <div className="adv-field">
                    <label htmlFor="adv-name">Full name</label>
                    <input
                      id="adv-name"
                      name="name"
                      autoComplete="name"
                      maxLength={100}
                      value={values.name}
                      onChange={setField("name")}
                      aria-invalid={Boolean(errors.name)}
                      aria-describedby={errors.name ? "adv-name-error" : undefined}
                    />
                    {errors.name && (
                      <p id="adv-name-error" className="adv-error">
                        {errors.name}
                      </p>
                    )}
                  </div>
                  <div className="adv-field">
                    <label htmlFor="adv-phone">Phone number</label>
                    <input
                      id="adv-phone"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      maxLength={20}
                      placeholder="+91"
                      value={values.phone}
                      onChange={setField("phone")}
                      aria-invalid={Boolean(errors.phone)}
                      aria-describedby={errors.phone ? "adv-phone-error" : undefined}
                    />
                    {errors.phone && (
                      <p id="adv-phone-error" className="adv-error">
                        {errors.phone}
                      </p>
                    )}
                  </div>
                  <div className="adv-field">
                    <label htmlFor="adv-email">
                      Email <span>Optional</span>
                    </label>
                    <input
                      id="adv-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      maxLength={255}
                      value={values.email}
                      onChange={setField("email")}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? "adv-email-error" : undefined}
                    />
                    {errors.email && (
                      <p id="adv-email-error" className="adv-error">
                        {errors.email}
                      </p>
                    )}
                  </div>
                  <div className="adv-field">
                    <label htmlFor="adv-interest">
                      Interested in <span>Optional</span>
                    </label>
                    <select
                      id="adv-interest"
                      name="interest"
                      value={values.interest}
                      onChange={setField("interest")}
                    >
                      <option value="">Choose an area</option>
                      {interests.map((interest) => (
                        <option key={interest}>{interest}</option>
                      ))}
                    </select>
                  </div>
                  <div className="adv-field adv-wide">
                    <label htmlFor="adv-message">
                      Your question <span>Optional</span>
                    </label>
                    <textarea
                      id="adv-message"
                      name="message"
                      rows={3}
                      maxLength={1000}
                      value={values.message}
                      onChange={setField("message")}
                      aria-invalid={Boolean(errors.message)}
                    />
                    {errors.message && <p className="adv-error">{errors.message}</p>}
                  </div>
                  <div className="adv-trap" aria-hidden="true">
                    <label htmlFor="adv-company">Company</label>
                    <input
                      id="adv-company"
                      name="company"
                      tabIndex={-1}
                      autoComplete="off"
                      value={values.trap}
                      onChange={setField("trap")}
                    />
                  </div>
                  {failed && (
                    <p className="adv-error adv-wide" role="alert">
                      We could not send your enquiry. Please try again.
                    </p>
                  )}
                  <button
                    type="submit"
                    className="button-primary adv-submit adv-wide"
                    disabled={mutation.isPending}
                  >
                    {mutation.isPending ? "Sending…" : "Request a call back"}{" "}
                    <ArrowRight size={16} />
                  </button>
                </form>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AdvisorFormContext.Provider>
  );
}
