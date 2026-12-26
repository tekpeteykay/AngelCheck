// The notifications pop-up and the guide both cover the whole screen, and both come up by themselves.
// This is how each knows the other is there or about to be, so they never show on top of each other.
let asking = false;
let guiding = false;

/** The notifications pop-up is showing, or hasn't decided yet whether to. */
export const isAsking = () => asking;
export const setAsking = (on: boolean) => { asking = on; };
/** The guide is showing. */
export const isGuiding = () => guiding;
export const setGuiding = (on: boolean) => { guiding = on; };
