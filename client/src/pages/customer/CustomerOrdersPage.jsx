import React, { useEffect, useState } from 'react';
import { Package, Truck, Loader2 } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import Badge from '../../components/Badge';
import EmptyState from '../../components/EmptyState';
import { orderAPI } from '../../api/client';

export default function CustomerOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orderAPI
      .list()
      .then(({ data }) => setOrders(data.orders || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <DashboardLayout
      title="My Orders"
      subtitle="View order details or ask SupportAI about any Order ID in chat."
    >
      {loading ? (
        <div className="flex justify-center py-16 text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading orders...
        </div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders found"
          description="Your order history will appear here."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {orders.map((order) => (
            <div
              key={order._id}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-xs font-mono text-indigo-600 font-semibold">
                    {order.orderId}
                  </span>
                  <p className="text-lg font-semibold text-slate-900 mt-0.5">
                    ${order.totalAmount.toFixed(2)}
                  </p>
                </div>
                <Badge value={order.orderStatus} />
              </div>

              <div className="space-y-1.5 border-t border-b border-slate-100 py-3">
                {order.products.map((p, idx) => (
                  <div key={idx} className="flex justify-between text-sm text-slate-700">
                    <span>
                      {p.quantity}x {p.name}
                    </span>
                    <span className="font-medium">${(p.price * p.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-slate-400" />
                  Tracking: {order.trackingNumber || 'Pending assignment'}
                </span>
                {order.estimatedDelivery && (
                  <span>
                    Est. Delivery: {new Date(order.estimatedDelivery).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </DashboardLayout>
  );
}
