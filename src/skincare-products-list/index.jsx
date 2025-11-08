import React from "react";
import { createRoot } from "react-dom/client";
import { useWidgetProps } from "../use-widget-props";
import { Sparkles, ShoppingCart, Star } from "lucide-react";
import sampleData from "./sample-products.json";

function App() {
  // Receive products data from ChatGPT via props
  // Falls back to sample data for local development
  const props = useWidgetProps(sampleData);

  // 🔍 DEBUG: Log received props
  React.useEffect(() => {
    console.log("=== SKINCARE WIDGET DEBUG ===");
    console.log("Props received:", props);
    console.log(
      "Props source:",
      props === sampleData ? "Sample Data (Fallback)" : "ChatGPT"
    );
    console.log("Products count:", props?.products?.length || 0);
    console.log("Title:", props?.title);
    console.log("Description:", props?.description);
    console.log("============================");
  }, [props]);

  const products = props?.products || [];
  const title = props?.title || "Skincare Products";
  const description =
    props?.description || "Recommended skincare products for your routine";

  const [showDebug, setShowDebug] = React.useState(false);

  return (
    <div className="antialiased w-full text-black px-4 pb-2 border border-black/10 rounded-2xl sm:rounded-3xl overflow-hidden bg-white">
      <div className="max-w-full">
        {/* Header Section */}
        <div className="flex flex-row items-center gap-4 sm:gap-4 border-b border-black/5 py-4">
          <div className="sm:w-18 w-16 aspect-square rounded-xl bg-gradient-to-br from-pink-100 via-purple-50 to-blue-100 flex items-center justify-center">
            <Sparkles className="h-8 w-8 text-purple-500" strokeWidth={1.5} />
          </div>
          <div>
            <div className="text-base sm:text-xl font-medium">{title}</div>
            <div className="text-sm text-black/60">{description}</div>
          </div>
          <div className="flex-auto hidden sm:flex justify-end pr-2">
            <button
              type="button"
              className="cursor-pointer inline-flex items-center rounded-full bg-gradient-to-r from-pink-500 to-purple-500 text-white px-4 py-1.5 sm:text-md text-sm font-medium hover:opacity-90 active:opacity-100"
            >
              View All
            </button>
          </div>
        </div>

        {/* Products List */}
        <div className="min-w-full text-sm flex flex-col">
          {products.length > 0 ? (
            products.map((product, i) => (
              <div
                key={product.id || i}
                className="px-3 -mx-2 rounded-2xl hover:bg-black/5 transition-colors cursor-pointer"
              >
                <div
                  style={{
                    borderBottom:
                      i === products.length - 1
                        ? "none"
                        : "1px solid rgba(0, 0, 0, 0.05)",
                  }}
                  className="flex w-full items-center gap-2 py-3"
                >
                  {/* Product Image and Info */}
                  <div className="min-w-0 w-full sm:w-3/5 flex items-center gap-3">
                    <img
                      src={
                        product.image ||
                        product.thumbnail ||
                        "https://via.placeholder.com/150?text=Product"
                      }
                      alt={product.name || "Product"}
                      className="h-16 w-16 sm:h-18 sm:w-18 rounded-xl object-cover ring ring-black/5"
                    />
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="font-medium text-sm sm:text-base truncate max-w-[40ch]">
                        {product.name || "Unnamed Product"}
                      </div>
                      {product.brand && (
                        <div className="text-xs sm:text-sm text-black/50">
                          {product.brand}
                        </div>
                      )}
                      <div className="flex items-center gap-3 text-xs sm:text-sm">
                        {product.rating && (
                          <div className="flex items-center gap-1 text-black/70">
                            <Star
                              strokeWidth={1.5}
                              className="h-3 w-3 text-yellow-500 fill-yellow-500"
                            />
                            <span>
                              {typeof product.rating === "number"
                                ? product.rating.toFixed(1)
                                : product.rating}
                            </span>
                          </div>
                        )}
                        {product.category && (
                          <div className="text-black/60 hidden sm:block">
                            {product.category}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Price */}
                  <div className="hidden sm:flex flex-col items-end px-3 text-black/80">
                    {product.price && (
                      <div className="font-semibold text-base">
                        $
                        {typeof product.price === "number"
                          ? product.price.toFixed(2)
                          : product.price}
                      </div>
                    )}
                    {product.originalPrice &&
                      product.originalPrice > product.price && (
                        <div className="text-xs text-black/40 line-through">
                          $
                          {typeof product.originalPrice === "number"
                            ? product.originalPrice.toFixed(2)
                            : product.originalPrice}
                        </div>
                      )}
                  </div>

                  {/* Mobile Price */}
                  <div className="sm:hidden flex flex-col items-end flex-1">
                    {product.price && (
                      <div className="font-semibold text-sm">
                        $
                        {typeof product.price === "number"
                          ? product.price.toFixed(2)
                          : product.price}
                      </div>
                    )}
                  </div>

                  {/* Add to Cart Button */}
                  <div className="py-2 whitespace-nowrap flex justify-end">
                    <button
                      className="p-2 hover:bg-black/5 rounded-full transition-colors"
                      aria-label="Add to cart"
                    >
                      <ShoppingCart
                        strokeWidth={1.5}
                        className="h-5 w-5 text-purple-600"
                      />
                    </button>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-black/60">
              <div className="flex flex-col items-center gap-2">
                <Sparkles className="h-8 w-8 text-black/20" strokeWidth={1.5} />
                <p>No products found.</p>
                <p className="text-xs">
                  Products will be displayed here when received from ChatGPT.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Mobile View All Button */}
        <div className="sm:hidden px-0 pt-2 pb-2">
          <button
            type="button"
            className="w-full cursor-pointer inline-flex items-center justify-center rounded-full bg-gradient-to-r from-pink-500 to-purple-500 text-white px-4 py-2 font-medium hover:opacity-90 active:opacity-100"
          >
            View All Products
          </button>
        </div>

        {/* 🔍 DEBUG Panel */}
        <div className="border-t border-black/10 pt-2 mt-2">
          <button
            onClick={() => setShowDebug(!showDebug)}
            className="text-xs text-black/40 hover:text-black/60 font-mono"
          >
            {showDebug ? "▼" : "▶"} Debug Info
          </button>
          {showDebug && (
            <div className="mt-2 p-3 bg-gray-50 rounded-lg text-xs font-mono overflow-auto max-h-60">
              <div className="mb-2 font-bold text-black/80">Props Source:</div>
              <div className="text-black/60 mb-3">
                {props === sampleData
                  ? "📦 Sample Data (Fallback)"
                  : "✅ ChatGPT Data"}
              </div>

              <div className="mb-2 font-bold text-black/80">Received Data:</div>
              <pre className="text-black/60 whitespace-pre-wrap break-words">
                {JSON.stringify(props, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

createRoot(document.getElementById("skincare-products-list-root")).render(
  <App />
);
