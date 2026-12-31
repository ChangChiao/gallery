// Automatic tour: stay in front of a work for a while, then walk on to the next.
const STAY_MS = 11000;
const FIRST_MS = 3000; // when started while already in front of a work

export function createTour({ onChange, next }) {
  let on = false;
  let leaveAt = 0;
  const set = (value) => {
    on = value;
    onChange(value);
  };
  return {
    stop() {
      if (on) set(false);
    },
    toggle(atWork) {
      set(!on);
      if (!on) return;
      if (atWork) leaveAt = performance.now() + FIRST_MS;
      else next();
    },
    arrived() {
      leaveAt = performance.now() + STAY_MS;
    },
    tick(now, atWork) {
      if (on && atWork && now > leaveAt) next();
    },
  };
}
