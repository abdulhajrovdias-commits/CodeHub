FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends libseccomp2 && rm -rf /var/lib/apt/lists/*
WORKDIR /runner
COPY sandbox.py server.py ./
ENV PYTHONDONTWRITEBYTECODE=1
RUN chmod -R a+rX /runner
USER 65534:65534
CMD ["python","-I","-B","/runner/server.py"]
