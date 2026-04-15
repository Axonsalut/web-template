import React, { useState } from 'react';
import { Form as FinalForm } from 'react-final-form';
import classNames from 'classnames';

import { FormattedMessage, useIntl } from '../../../util/reactIntl';
import { timestampToDate } from '../../../util/dates';
import { propTypes } from '../../../util/types';
import { BOOKING_PROCESS_NAME } from '../../../transactions/transaction';

import { Form, H6, PrimaryButton, FieldSelect } from '../../../components';

import EstimatedCustomerBreakdownMaybe from '../EstimatedCustomerBreakdownMaybe';
import FieldDateAndTimeInput from './FieldDateAndTimeInput';
import FetchLineItemsError from '../FetchLineItemsError/FetchLineItemsError.js';

import css from './BookingTimeForm.module.css';

const handleFetchLineItems = props => formValues => {
  const {
    listingId,
    isOwnListing,
    fetchLineItemsInProgress,
    onFetchTransactionLineItems,
    seatsEnabled,
  } = props;
  const { bookingStartTime, bookingEndTime, seats, priceVariantName } = formValues.values;
  const startDate = bookingStartTime ? timestampToDate(bookingStartTime) : null;
  const endDate = bookingEndTime ? timestampToDate(bookingEndTime) : null;

  const isStartBeforeEnd = bookingStartTime < bookingEndTime;
  const seatsMaybe = seatsEnabled && seats > 0 ? { seats: parseInt(seats, 10) } : {};
  const priceVariantMaybe = priceVariantName ? { priceVariantName } : {};

  if (bookingStartTime && bookingEndTime && isStartBeforeEnd && !fetchLineItemsInProgress) {
    const orderData = {
      bookingStart: startDate,
      bookingEnd: endDate,
      ...seatsMaybe,
      ...priceVariantMaybe,
    };
    onFetchTransactionLineItems({
      orderData,
      listingId,
      isOwnListing,
    });
  }
};

const onPriceVariantChange = props => value => {
  const { form: formApi, seatsEnabled } = props;
  formApi.batch(() => {
    formApi.change('bookingStartDate', null);
    formApi.change('bookingStartTime', null);
    formApi.change('bookingEndTime', null);
    if (seatsEnabled) {
      formApi.change('seats', 1);
    }
  });
};

// Calcula las horas entre dos timestamps
const calcHours = (startTime, endTime) => {
  if (!startTime || !endTime) return 0;
  const start = parseInt(startTime);
  const end = parseInt(endTime);
  return Math.max(0, (end - start) / (1000 * 60 * 60));
};

export const BookingTimeForm = props => {
  const intl = useIntl();
  const {
    rootClassName,
    className,
    price: unitPrice,
    dayCountAvailableForBooking,
    marketplaceName,
    seatsEnabled,
    isPriceVariationsInUse,
    priceVariants = [],
    priceVariantFieldComponent: PriceVariantFieldComponent,
    preselectedPriceVariant,
    isPublishedListing,
    ...rest
  } = props;

  const [seatsOptions, setSeatsOptions] = useState([1]);
  const [extraDays, setExtraDays] = useState([]);

  const initialValuesMaybe =
    priceVariants.length > 1 && preselectedPriceVariant
      ? { initialValues: { priceVariantName: preselectedPriceVariant?.name } }
      : priceVariants.length === 1
      ? { initialValues: { priceVariantName: priceVariants?.[0]?.name } }
      : {};

  const classes = classNames(rootClassName || css.root, className);

  const handleAddDay = () => {
    setExtraDays(prev => [...prev, { id: Date.now(), startTime: null, endTime: null }]);
  };

  const handleRemoveDay = id => {
    setExtraDays(prev => prev.filter(d => d.id !== id));
  };

  const handleExtraDayChange = (id, startTime, endTime) => {
    setExtraDays(prev =>
      prev.map(d => (d.id === id ? { ...d, startTime, endTime } : d))
    );
  };

  return (
    <FinalForm
      {...initialValuesMaybe}
      {...rest}
      unitPrice={unitPrice}
      render={formRenderProps => {
        const {
          endDatePlaceholder,
          startDatePlaceholder,
          form,
          pristine,
          handleSubmit,
          listingId,
          values,
          monthlyTimeSlots,
          timeSlotsForDate,
          onFetchTimeSlots,
          timeZone,
          lineItems,
          fetchLineItemsInProgress,
          fetchLineItemsError,
          payoutDetailsWarning,
          isOwnListing,
          finePrintComponent: FinePrint,
        } = formRenderProps;

        const startTime = values?.bookingStartTime || null;
        const endTime = values?.bookingEndTime || null;
        const startDate = startTime ? timestampToDate(startTime) : null;
        const endDate = endTime ? timestampToDate(endTime) : null;
        const priceVariantName = values?.priceVariantName || null;

        // Calcular horas totales de todos los días
        const day1Hours = calcHours(startTime, endTime);
        const extraHours = extraDays.reduce((total, d) => {
          return total + calcHours(d.startTime, d.endTime);
        }, 0);
        const totalHours = day1Hours + extraHours;

        // Precio por hora
        const pricePerHour = unitPrice?.amount || 0;
        const currency = unitPrice?.currency || 'EUR';

        // Precio total en centimos
        const totalAmount = Math.round(pricePerHour * totalHours);

        const breakdownData =
          startDate && endDate
            ? { startDate, endDate }
            : null;

        const showEstimatedBreakdown =
          breakdownData && lineItems && !fetchLineItemsInProgress && !fetchLineItemsError;

        const onHandleFetchLineItems = handleFetchLineItems(props);
        const submitDisabled = isPriceVariationsInUse && !isPublishedListing;

        return (
          <Form onSubmit={handleSubmit} className={classes} enforcePagePreloadFor="CheckoutPage">
            {PriceVariantFieldComponent ? (
              <PriceVariantFieldComponent
                priceVariants={priceVariants}
                priceVariantName={priceVariantName}
                onPriceVariantChange={onPriceVariantChange(formRenderProps)}
                disabled={!isPublishedListing}
              />
            ) : null}

            {/* DÍA 1 */}
            {monthlyTimeSlots && timeZone ? (
              <div className={css.dayBlock}>
                <div className={css.dayBlockHeader}>
                  <span className={css.dayBlockTitle}>
                    <FormattedMessage id="BookingTimeForm.day1Title" defaultMessage="Día 1" />
                  </span>
                </div>
                <FieldDateAndTimeInput
                  seatsEnabled={seatsEnabled}
                  setSeatsOptions={setSeatsOptions}
                  startDateInputProps={{
                    label: intl.formatMessage({ id: 'BookingTimeForm.bookingStartTitle' }),
                    placeholderText: startDatePlaceholder,
                  }}
                  endDateInputProps={{
                    label: intl.formatMessage({ id: 'BookingTimeForm.bookingEndTitle' }),
                    placeholderText: endDatePlaceholder,
                  }}
                  className={css.bookingDates}
                  listingId={listingId}
                  onFetchTimeSlots={onFetchTimeSlots}
                  monthlyTimeSlots={monthlyTimeSlots}
                  timeSlotsForDate={timeSlotsForDate}
                  values={values}
                  intl={intl}
                  form={form}
                  pristine={pristine}
                  disabled={isPriceVariationsInUse && !priceVariantName}
                  timeZone={timeZone}
                  dayCountAvailableForBooking={dayCountAvailableForBooking}
                  handleFetchLineItems={onHandleFetchLineItems}
                />
              </div>
            ) : null}

            {/* DÍAS EXTRA */}
            {extraDays.map((day, index) => (
              <div key={day.id} className={css.dayBlock}>
                <div className={css.dayBlockHeader}>
                  <span className={css.dayBlockTitle}>
                    <FormattedMessage
                      id="BookingTimeForm.dayNTitle"
                      defaultMessage="Día {number}"
                      values={{ number: index + 2 }}
                    />
                  </span>
                  <button
                    type="button"
                    className={css.removeDayButton}
                    onClick={() => handleRemoveDay(day.id)}
                  >
                    ✕ <FormattedMessage id="BookingTimeForm.removeDay" defaultMessage="Eliminar" />
                  </button>
                </div>
                <FieldDateAndTimeInput
                  seatsEnabled={seatsEnabled}
                  setSeatsOptions={setSeatsOptions}
                  startDateInputProps={{
                    label: intl.formatMessage({ id: 'BookingTimeForm.bookingStartTitle' }),
                    placeholderText: startDatePlaceholder,
                  }}
                  endDateInputProps={{
                    label: intl.formatMessage({ id: 'BookingTimeForm.bookingEndTitle' }),
                    placeholderText: endDatePlaceholder,
                  }}
                  className={css.bookingDates}
                  listingId={listingId}
                  onFetchTimeSlots={onFetchTimeSlots}
                  monthlyTimeSlots={monthlyTimeSlots}
                  timeSlotsForDate={timeSlotsForDate}
                  values={values}
                  intl={intl}
                  form={form}
                  pristine={pristine}
                  disabled={isPriceVariationsInUse && !priceVariantName}
                  timeZone={timeZone}
                  dayCountAvailableForBooking={dayCountAvailableForBooking}
                  handleFetchLineItems={(fv) => {
                    const st = fv?.values?.bookingStartTime;
                    const et = fv?.values?.bookingEndTime;
                    handleExtraDayChange(day.id, st, et);
                    onHandleFetchLineItems(fv);
                  }}
                  formId={`extraDay_${day.id}`}
                />
              </div>
            ))}

            {/* BOTÓN AÑADIR DÍA */}
            {monthlyTimeSlots && timeZone && extraDays.length < 6 ? (
              <button
                type="button"
                className={css.addDayButton}
                onClick={handleAddDay}
              >
                + <FormattedMessage id="BookingTimeForm.addDay" defaultMessage="Añadir otro día" />
              </button>
            ) : null}

            {/* RESUMEN DÍAS EXTRA */}
{extraDays.length > 0 && totalHours > 0 && day1Hours > 0 ? (
  <div className={css.totalPriceContainer}>
    <div className={css.totalPriceRow}>
      <span>Día 1</span>
      <span>{day1Hours}h — {((pricePerHour * day1Hours) / 100).toFixed(2)} {currency}</span>
    </div>
    {extraDays.map((d, i) => {
      const h = calcHours(d.startTime, d.endTime);
      return h > 0 ? (
        <div key={d.id} className={css.totalPriceRow}>
          <span>Día {i + 2}</span>
          <span>{h}h — {((pricePerHour * h) / 100).toFixed(2)} {currency}</span>
        </div>
      ) : null;
    })}
    <hr className={css.totalDivider} />
    <div className={css.totalPriceRow}>
      <strong>Total {totalHours}h</strong>
      <strong>{(totalAmount / 100).toFixed(2)} {currency}</strong>
    </div>
    <div className={css.totalPriceNote}>
      * La comisión final se calculará al confirmar la reserva
    </div>
  </div>
) : null}

            {seatsEnabled ? (
              <FieldSelect
                name="seats"
                id="seats"
                disabled={!startTime}
                showLabelAsDisabled={!startTime}
                label={intl.formatMessage({ id: 'BookingTimeForm.seatsTitle' })}
                className={css.fieldSeats}
                onChange={values => {
                  onHandleFetchLineItems({
                    values: {
                      priceVariantName,
                      bookingStartDate: startDate,
                      bookingStartTime: startTime,
                      bookingEndDate: endDate,
                      bookingEndTime: endTime,
                      seats: values,
                    },
                  });
                }}
              >
                <option disabled value="">
                  {intl.formatMessage({ id: 'BookingTimeForm.seatsPlaceholder' })}
                </option>
                {seatsOptions.map(s => (
                  <option value={s} key={s}>
                    {s}
                  </option>
                ))}
              </FieldSelect>
            ) : null}

            {showEstimatedBreakdown ? (
              <div className={css.priceBreakdownContainer}>
                <H6 as="h3" className={css.bookingBreakdownTitle}>
                  <FormattedMessage id="BookingTimeForm.priceBreakdownTitle" />
                </H6>
                <hr className={css.totalDivider} />
                <EstimatedCustomerBreakdownMaybe
                  breakdownData={breakdownData}
                  lineItems={lineItems}
                  timeZone={timeZone}
                  currency={unitPrice.currency}
                  marketplaceName={marketplaceName}
                  processName={BOOKING_PROCESS_NAME}
                />
              </div>
            ) : null}
            <FetchLineItemsError error={fetchLineItemsError} />

            <div className={css.submitButton}>
              <PrimaryButton
                type="submit"
                inProgress={fetchLineItemsInProgress}
                disabled={submitDisabled}
              >
                <FormattedMessage id="BookingTimeForm.requestToBook" />
              </PrimaryButton>
            </div>
            <FinePrint payoutDetailsWarning={payoutDetailsWarning} isOwnListing={isOwnListing} />
          </Form>
        );
      }}
    />
  );
};

export default BookingTimeForm;