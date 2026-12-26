import type { FollowUp } from "./store";

// Follow-ups are only ever seen by the office, so these words are in English.

export const outcomes = ["Spoke to them", "Spoke to the family", "Spoke to the visitor", "Called 999", "Told adult social care", "Contacted their GP", "Sent someone round", "False alarm"];

export function followUpTitle(kind: FollowUp["kind"], person?: string, staff?: string) {
  const who = person || "someone";
  return {
    concern: `Concern: ${who}`,
    no_answer: `No answer: ${who}`,
    help: `${staff || "A visitor"} asked for help`,
    late: `Not arrived yet: ${who}`,
    overdue: `Visit not finished: ${who}`,
    unassigned: `No visitor: ${who}`,
  }[kind];
}
