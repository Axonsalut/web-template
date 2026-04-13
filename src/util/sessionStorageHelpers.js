import { isEmpty } from './common';

import { types as sdkTypes } from './sdkLoader';

const REFERRAL_ID_SESSION_STORAGE_KEY = 'referralSource';

// TODO: add comments

export const hasValidReferralLinkMaybe = (urlReferral, userTypes) => {
  if (isEmpty(urlReferral)) {
    return false;
  }

  // TODO: clean up
  const referralSources = userTypes.flatMap(userType => {
    return Object.keys(userType.referralSources)[0];
  });
  const urlReferralKey = Object.keys(urlReferral)[0];

  // Check if the urlReferral is valid across user types
  if (referralSources.includes(urlReferralKey)) {
    return true;
  }

  return false;
};

export const storeReferralDataToSession = referralData => {
  // Don't store the referral ID if it has already been stored
  if (!hasReferralDataBeenStored(referralData)) {
    if (window && window.sessionStorage && referralData) {
      // Convert referral ID values to strings before storing, this is because
      // parse() parses the ID value into a number
      const sources = Object.fromEntries(
        Object.entries(referralData).map(([k, v]) => [k, typeof v === 'number' ? v.toString() : v])
      );

      const data = {
        sources,
        expiresAt: new Date(),
      };

      const replacer = function(k, v) {
        if (this[k] instanceof Date) {
          return { date: v, _serializedType: 'SerializableDate' };
        }
        return sdkTypes.replacer(k, v);
      };

      const storableData = JSON.stringify(data, replacer);
      window.sessionStorage.setItem(REFERRAL_ID_SESSION_STORAGE_KEY, storableData);
    }
  }
};

export const getStoredReferralDataFromSession = () => {
  if (window && window.sessionStorage) {
    const retrievedReferralData = window.sessionStorage.getItem(REFERRAL_ID_SESSION_STORAGE_KEY);

    const reviver = (k, v) => {
      if (v && typeof v === 'object' && v._serializedType === 'SerializableDate') {
        // Dates are expected to be stored as:
        // { date: new Date(), _serializedType: 'SerializableDate' }
        return new Date(v.date);
      }
      return sdkTypes.reviver(k, v);
    };

    const referralSource = retrievedReferralData ? JSON.parse(retrievedReferralData, reviver) : {};
    return referralSource;
  }

  return {};
};

export const clearStoredReferralDataInSession = () => {
  if (window && window.sessionStorage) {
    window.sessionStorage.removeItem(REFERRAL_ID_SESSION_STORAGE_KEY);
  }
};

export const hasReferralDataBeenStored = urlReferral => {
  const storedData = getStoredReferralDataFromSession();

  if (storedData == null || storedData?.sources == null) {
    return false;
  }

  const urlReferralKeys = Object.keys(urlReferral);
  const storedDataKeys = Object.keys(storedData?.sources);

  // Check if urlReferral's ID + key are already stored in session storage
  if (urlReferralKeys.length !== storedDataKeys.length) {
    return false;
  }

  // TODO: cleanup?
  for (let i = 0; i < urlReferralKeys.length; i++) {
    const urlReferralKey = urlReferralKeys[i];
    const storedDataKey = storedDataKeys[i];

    // If any key or value doesn't match, the stored data differs from the URL referral
    if (
      urlReferralKey !== storedDataKey ||
      urlReferral[urlReferralKey] != storedData.sources[storedDataKey]
    ) {
      return false;
    }
  }

  return true;
};

export const pickReferralData = (userTypeConfig, referralSources) => {
  // Keys configured as valid referral sources for this user type
  const validReferralSources = userTypeConfig?.referralSources;
  if (!validReferralSources || !referralSources) return {};

  // Only pick referral
  // return entries whose keys are present in the user type's referral source config,
  // removing any unrecognised keys from referralSources
  const entries = Object.entries(referralSources).filter(([key]) => key in validReferralSources);
  return Object.fromEntries(entries);
};
