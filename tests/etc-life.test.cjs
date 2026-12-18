"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),L=require("../lib/etc-life.cjs");
test("strict date and birthday without year",()=>{assert(L.dateOK("2028-02-29"));assert(!L.dateOK("2027-02-29"));assert(!L.dateOK("2026-04-31"));assert(!L.dateOK("2026-1-01"));assert(L.birthdayOK("02-29"));assert(!L.birthdayOK("2001-02-28"));assert(!L.birthdayOK("04-31"));});
test("annual dates and RSVP occurrence never roll silently",()=>{assert.equal(L.nextAnnual("12-16","2026-12-16"),"2026-12-16");assert.equal(L.nextAnnual("12-15","2026-12-16"),"2027-12-15");assert.equal(L.nextAnnual("02-29","2026-12-16"),"2028-02-29");assert.equal(L.occurrence("2026-12-15",false,"2026-12-16"),null);assert.equal(L.occurrence("2027-01-03",true,"2026-12-16"),"2027-01-03");assert.equal(L.occurrence("2026-12-15",true,"2026-12-16"),"2027-12-15");});
test("local honors do not include official stars",()=>{assert(!L.honors.includes("star"));assert(!L.honors.includes("champion"));});
