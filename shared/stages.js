export const stages = ["Saved", "Applied", "Interview", "Offer", "Closed"];
export const active = (stage) => !["Closed", "Offer"].includes(stage);
