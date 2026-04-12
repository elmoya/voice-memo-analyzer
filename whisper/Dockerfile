# Builds whisper.cpp from source with CUDA.
# First build takes ~5-10 min; subsequent builds use layer cache.

FROM nvidia/cuda:12.6.0-devel-ubuntu22.04 AS builder

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y \
    build-essential cmake git wget \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /build
RUN git clone --depth 1 https://github.com/ggerganov/whisper.cpp.git .

# libcuda.so is injected by the NVIDIA runtime at container start.
# At build time we point the linker at the stub so cmake can resolve it.
RUN ln -sf /usr/local/cuda/lib64/stubs/libcuda.so /usr/local/cuda/lib64/libcuda.so.1

RUN cmake -B build \
    -DGGML_CUDA=ON \
    -DCMAKE_CUDA_ARCHITECTURES="75;80;86;89;90" \
    && cmake --build build -j$(nproc) --target whisper-server

# Collect binary + all shared libs into /install — avoids cmake --install
# trying to install targets we didn't build (whisper-cli, etc.)
RUN mkdir -p /install/bin /install/lib && \
    cp /build/build/bin/whisper-server /install/bin/ && \
    find /build/build -name "*.so*" -not -path "*/CMakeFiles/*" \
      | xargs -I{} cp -P {} /install/lib/

# ---- runtime ----
FROM nvidia/cuda:12.6.0-runtime-ubuntu22.04

ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y wget libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /install/bin/whisper-server /app/whisper-server
COPY --from=builder /install/lib/ /usr/local/lib/
RUN ldconfig

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

VOLUME ["/models"]
EXPOSE 8080

ENTRYPOINT ["/entrypoint.sh"]
