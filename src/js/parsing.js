import { dict } from "./dictionary.js";

//**************************************************//
// PARSING

export const parseText = (text) => {
  // Text parsing. Tricky.

  // Idea: At each parse point (initially 0), take the longest substring matching any word in the dictionary.
  // If there is none, add the position to an invalid set and move the parse point on 1 to go again.
  // If there is one, move to the end of that longest match and go again.

  // The problem is that this will fail when one thing is a prefix of
  // another, e.g. it will not be able to read "ABC" as "A BC" if there
  // is also a word "AB"

  // But I don't know what the game does in these cases either!
  // So it's good enough for now

  text = text.toUpperCase();

  const signals = [];
  const invalid = [];

  // Put "invalid" into contiguous blocks of characters.
  const addInvalid = (n) => {
    if (invalid.length === 0) {
      invalid.push([n]);
      return;
    }
    // Invariant: "lastArr" is nonempty
    let lastArr = invalid[invalid.length - 1];
    let last = lastArr[lastArr.length - 1];
    console.log(lastArr, last, n);
    if (n === last + 1) {
      lastArr.push(n);
    }
    else {
      invalid.push([n]);
    }
  }

  let ix = 0;
  while (ix < text.length) {
    if (text[ix] === " ") {
      ix++;
      continue;
    }

    // Raw signal in the form |-100 or |5
    if (text[ix] === "|") {
      const numStr = text.slice(ix + 1).match(/^-?\d+/)?.[0];
      if (numStr) {
        const num = parseInt(numStr, 10);
        signals.push(num);
        ix += numStr.length + 1;
        continue;
      }
    }

    // Try matching a nonnegative integer
    // ... in base 10 :(
    const numStr = text.slice(ix).match(/^\d+/)?.[0];
    if (numStr) {
      const num = parseInt(numStr, 10);
      signals.push(num);
      ix += numStr.length;
      continue;
    }

    // Otherwise match signals

    const matches = [];
    Object.entries(dict).forEach(([signal, word]) => {
      if (text.startsWith(word.value, ix)) {
        matches.push({ signal, value: word.value });
      }
    });

    if (matches.length === 0) {
      addInvalid(ix);
      ix++;
      continue;
    }

    matches.sort((a, b) => a.value.length - b.value.length);

    // There cannot be two matches of the same length as they would
    // be the same word.
    let longestMatch = matches[matches.length - 1];
    // Signals are stored as strings in the dict because object
    // keys are always strings
    signals.push(parseInt(longestMatch.signal, 10));
    ix += longestMatch.value.length;
    continue;
  }

  // Must be no invalid signals
  if (invalid.length === 0) {
    return signals;
  }
  else {
    invalid.map(chars => {
      let str = chars.map(ix => text[ix]).join("");
      return `Unknown token ${str} at position ${chars[0]}`;
    }).join("; ");
    return null;
  }
}

const SIGNAL_IMAGE = -53;
const SIGNAL_BALL = -52;
const SIGNAL_START = -14;
const SIGNAL_END = -15;
const SIGNAL_SEP = -3;
const SIGNAL_NEG = -1;
const SIGNAL_DEC = -10;

// Returns the spheredata in a nicer format for rendering
export const parseSphereData = (message) => {
  // CHECK IF RENDER IN DICTIONARY
  if (!dict[SIGNAL_IMAGE])
    return false;

  try {
    // If no image signal, doesn't contain an image
    if (!message.includes(SIGNAL_IMAGE))
      return false;

    let current = 0;
    let allSpheres = [];
    let lastCheckedImage = -1;
    // outer while loop to find image starts
    while (current < message.length) {
      allSpheres = [];
      if (lastCheckedImage == current) current++;
      current = message.indexOf(SIGNAL_IMAGE, current);
      lastCheckedImage = current;
      if (current == -1) return false;
      if (message[++current] != SIGNAL_START) continue;

      // inner while loop to read data
      while (current < message.length) {
        let error = false; // flag for breaking from this loop to be used in a later for loop
        let currentSphere = [];
        // If not followed by "sphere" then fail
        if (message[++current] != SIGNAL_BALL) {
          break;
        }

        // Check for 5 numbers that make a sphere

        // checks the first 4 numbers with decimal support
        for (let i = 0; i < 4; i++) {
          let negated = false;
          let decimal = false;
          let numString = "";
          current++;
          // Consume negation if present for first 3
          // Cancel if the radius is negative
          if (message[current] == SIGNAL_NEG) {
            if (i < 3) {
              current++;
              negated = true;
            }
            else {
              error = true;
              break;
            }
          }
          // Add integer portion
          while (message[current] >= 0) {
            numString += String(message[current]);
            current++;
          }
          // Check for decimal
          if (message[current] == SIGNAL_DEC) {
            // Consumes decimal point
            current++;
            decimal = true;
            numString += ".";
          }
          // Add fractional portion
          while (decimal && message[current] >= 0) {
            numString += String(message[current]);
            current++;
          }

          let currentNumber = parseFloat(numString);
          if (isNaN(currentNumber)) {
            error = true;
            break;
          }
          // Treat negation
          // Put number into the currentSphere array
          currentSphere.push(currentNumber * (negated ? -1 : 1));

          if (message[current] != SIGNAL_SEP) {
            error = true;
            break;
          }
        } // for loop for checking first 4 numbers as decimals
        if (error || message[current] != SIGNAL_SEP) break;
        current++;
        let numString = "";
        while (message[current] >= 0) {
          numString += String(message[current]);
          current++;
        }
        let color = parseInt(numString);
        if (isNaN(color) || color < 0 || color > 64) break;
        // Check final pos number and bracket, also enforce less than 64

        currentSphere.push(color);
        allSpheres.push(currentSphere);
        // early break to prevent oob errors from cancelling perfectly valid images
        if (current >= message.length) break;
        // check next sphere
        if (message[current] === SIGNAL_SEP) {
          continue;
        }
        // If not a closing brace or end of transmission, failure
        if (message[current] != SIGNAL_END) {
          break;
        }
        else {
          // if it ends with |-15, exit both while loops
          current = message.length; // sets the condition of outer loop to false; break from the outer while loop as well
          break;
        }
      } // inner while loop to read data
    } // outer while loop to find image starts

    console.log("ALLSPHERES")
    console.log(allSpheres)
    return allSpheres; // Returns a nice 2d array of 5-number sphere data
  }
  catch (error) {
    return false;
  }
}