FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app

COPY requirements.txt .
RUN pip install -r requirements.txt

# سورس سوبارو يُنسخ للصورة كقالب فقط؛ كل مستخدم يحصل على نسخة معزولة
COPY subaru/ /opt/subaru/
COPY app.py /app/app.py

RUN useradd -m -u 10001 engine && mkdir -p /data/sessions && chown -R engine /data
USER engine

EXPOSE 8080
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8080"]
