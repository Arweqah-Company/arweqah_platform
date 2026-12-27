/** The link a person gave as the proof; it opens apart. */
export function ProofLink({ link }: { link: string }) {
  return <a className="break-all font-medium text-link underline" dir="ltr" href={link} target="_blank" rel="noopener noreferrer">{link}</a>;
}
