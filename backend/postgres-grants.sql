BEGIN;
GRANT USAGE ON SCHEMA farmconnect TO farmconnect_app;
GRANT SELECT, INSERT, UPDATE ON
  farmconnect.users, farmconnect.listings, farmconnect.bookings,
  farmconnect.buyer_requests, farmconnect.crop_offers,
  farmconnect.demo_orders, farmconnect.dealers, farmconnect.product_reviews,
  farmconnect.dealer_orders, farmconnect.order_notifications, farmconnect.mandi_snapshots
  TO farmconnect_app;
GRANT SELECT, INSERT, DELETE ON farmconnect.sessions, farmconnect.favourites TO farmconnect_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON farmconnect.dealer_stock TO farmconnect_app;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA farmconnect TO farmconnect_app;
COMMIT;
